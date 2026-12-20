"""One interface, two stores: memory on the laptop, DynamoDB on AWS."""
import copy
import json
import os
import threading
import time

KEEP = 2 * 24 * 3600


class MemoryStore:
    def __init__(self):
        self.trips, self.alerts_by_trip, self.watched, self.last_run, self.live, self.pairs = {}, {}, set(), None, None, {}
        self.lock = threading.Lock()

    def create(self, trip):
        with self.lock:
            self.trips[trip["id"]] = {**copy.deepcopy(trip), "version": 1}
            self.watched.add(trip["id"])

    def get(self, trip_id):
        with self.lock:
            return copy.deepcopy(self.trips.get(trip_id))

    def update(self, trip):
        """Save only if nobody else saved since `trip` was read."""
        with self.lock:
            live = self.trips.get(trip["id"])
            if not live or live["version"] != trip["version"]:
                return False
            self.trips[trip["id"]] = {**copy.deepcopy(trip), "version": trip["version"] + 1}
            return True

    def delete(self, trip_id):
        with self.lock:
            self.watched.discard(trip_id)
            self.trips.pop(trip_id, None)
            self.alerts_by_trip.pop(trip_id, None)

    def active(self):
        with self.lock:
            return sorted(self.watched)

    def stop_watching(self, trip_id):
        with self.lock:
            self.watched.discard(trip_id)

    def claim_alert(self, trip, key, alert):
        """True for the first caller only, so a retried run cannot send twice."""
        with self.lock:
            alerts = self.alerts_by_trip.setdefault(trip["id"], {})
            if key in alerts:
                return False
            alerts[key] = copy.deepcopy(alert)
            return True

    def release_alert(self, trip_id, key):
        with self.lock:
            self.alerts_by_trip.get(trip_id, {}).pop(key, None)

    def alerts(self, trip_id):
        with self.lock:
            return [copy.deepcopy(a) for _, a in sorted(self.alerts_by_trip.get(trip_id, {}).items())]

    def set_last_run(self, real):
        self.last_run = real

    def get_last_run(self):
        return self.last_run

    def set_live(self, run):
        self.live = copy.deepcopy(run)

    def get_live(self):
        return copy.deepcopy(self.live)

    def clear_live(self):
        self.live = None

    def set_pair(self, key, pair):
        self.pairs[key] = pair

    def get_pair(self, key):
        return self.pairs.get(key)


class DynamoStore:
    """Items hold their content as JSON text in `data`, which avoids DynamoDB's Decimal numbers."""

    def __init__(self, table):
        self.table = table
        self.conflict = table.meta.client.exceptions.ConditionalCheckFailedException

    def _item(self, pk, sk, data, created, **extra):
        return {"pk": pk, "sk": sk, "data": json.dumps(data), "expires": int(created) + KEEP, **extra}

    def _query(self, pk):
        ask = {"KeyConditionExpression": "pk = :p", "ExpressionAttributeValues": {":p": pk}, "ConsistentRead": True}
        items = []
        while True:
            page = self.table.query(**ask)
            items += page["Items"]
            if "LastEvaluatedKey" not in page:
                return items
            ask["ExclusiveStartKey"] = page["LastEvaluatedKey"]

    def create(self, trip):
        # Watch entry first: if the second write fails, the watcher just skips an entry with no trip.
        self.table.put_item(Item=self._item("ACTIVE", f"TRIP#{trip['id']}", {}, trip["created"]))
        self.table.put_item(Item=self._item(f"TRIP#{trip['id']}", "META", trip, trip["created"], version=1))

    def get(self, trip_id):
        item = self.table.get_item(Key={"pk": f"TRIP#{trip_id}", "sk": "META"}, ConsistentRead=True).get("Item")
        return {**json.loads(item["data"]), "version": int(item["version"])} if item else None

    def update(self, trip):
        """Save only if nobody else saved since `trip` was read."""
        item = self._item(f"TRIP#{trip['id']}", "META", trip, trip["created"], version=trip["version"] + 1)
        try:
            self.table.put_item(Item=item, ConditionExpression="version = :v",
                                ExpressionAttributeValues={":v": trip["version"]})
            return True
        except self.conflict:
            return False

    def delete(self, trip_id):
        self.stop_watching(trip_id)
        for item in self._query(f"TRIP#{trip_id}"):
            self.table.delete_item(Key={"pk": item["pk"], "sk": item["sk"]})

    def active(self):
        return [item["sk"].removeprefix("TRIP#") for item in self._query("ACTIVE")]

    def stop_watching(self, trip_id):
        self.table.delete_item(Key={"pk": "ACTIVE", "sk": f"TRIP#{trip_id}"})

    def claim_alert(self, trip, key, alert):
        """True for the first caller only, so a retried run cannot send twice."""
        try:
            self.table.put_item(Item=self._item(f"TRIP#{trip['id']}", f"ALERT#{key}", alert, trip["created"]),
                                ConditionExpression="attribute_not_exists(pk)")
            return True
        except self.conflict:
            return False

    def release_alert(self, trip_id, key):
        self.table.delete_item(Key={"pk": f"TRIP#{trip_id}", "sk": f"ALERT#{key}"})

    def alerts(self, trip_id):
        return [json.loads(i["data"]) for i in self._query(f"TRIP#{trip_id}") if i["sk"].startswith("ALERT#")]

    def set_last_run(self, real):
        self.table.put_item(Item=self._item("HEALTH", "WATCHER", real, real))

    def get_last_run(self):
        item = self.table.get_item(Key={"pk": "HEALTH", "sk": "WATCHER"}).get("Item")
        return json.loads(item["data"]) if item else None

    def set_live(self, run):
        self.table.put_item(Item={"pk": "LIVE", "sk": "RUN", "data": json.dumps(run)})

    def get_live(self):
        item = self.table.get_item(Key={"pk": "LIVE", "sk": "RUN"}, ConsistentRead=True).get("Item")
        return json.loads(item["data"]) if item else None

    def clear_live(self):
        self.table.delete_item(Key={"pk": "LIVE", "sk": "RUN"})

    def set_pair(self, key, pair):
        self.table.put_item(Item=self._item("PAIR", key, pair, time.time()))

    def get_pair(self, key):
        item = self.table.get_item(Key={"pk": "PAIR", "sk": key}).get("Item")
        return json.loads(item["data"]) if item else None


def from_environment():
    import boto3  # only present on AWS

    return DynamoStore(boto3.resource("dynamodb").Table(os.environ["TABLE"]))
