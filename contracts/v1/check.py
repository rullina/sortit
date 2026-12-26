"""Check the shared examples, without loading any product module or personal data."""
from pathlib import Path
import json

def check(d):
    assert d["version"] == 1 and d["synthetic"] is True
    parents = {p["id"]:p["parent"] for p in d["places"]}
    assert len(parents) == len(d["places"])
    def path(place):
        seen = set()
        while place is not None:
            assert place in parents and place not in seen
            seen.add(place)
            place = parents[place]
        return seen
    for place in parents:
        assert "room" in path(place)
    ids = {i["id"] for i in d["items"]}
    assert len(ids) == len(d["items"]) and all(i["home"] in parents for i in d["items"])
    trip = d["trip"]
    assert set(trip["required"]) == ids
    expected = {c["after"]:c for c in trip["checks"]}
    locations, seen, bag = {}, set(), {"out":set(), "back":set()}
    leg = "out"
    for e in d["events"]:
        item, place = e["item"], e["at"]
        assert e["id"] not in seen and item in ids and place in parents
        seen.add(e["id"])
        locations[item] = place
        if "utterance" in e:
            assert {v for k,v in d["capture"]["aliases"].items() if k in e["utterance"].lower()} == {item,place}
        if e["kind"] == "packed":
            leg = e["leg"]
            assert "bag" in path(place)
            bag[leg].add(item)
        else:
            assert e["kind"] == "seen"
        if e["id"] in expected:
            c = expected[e["id"]]
            due = set(trip["required" if leg=="out" else "outboundSnapshot"])
            assert locations["head"] == c["focus"]
            assert due - bag[leg] == set(c["missing"])
    assert set(expected) <= seen and bag["out"] == set(trip["outboundSnapshot"])
    assert expected["obs2"]["focus"] == "cab"
    assert all(expected[k]["missing"] == ["head"] for k in ("obs3","obs5"))
    p = d["packing"]
    assert p["item"] == d["asset"]["item"] == "head" and p["pocket"] in parents
    size = p["envelopeMm"]
    assert all(0 < a <= b for a,b in zip(size,p["innerMm"],strict=True))
    assert ["candidate" if all(a <= b for a,b in zip(size[:2],p[key],strict=True)) else "blocked"
            for key in ("clearOpeningMm","narrowOpeningMm")] == p["expected"]
    equipment = d["equipment"]
    match = d["capture"]["ambiguous"]
    assert {x["id"] for x in equipment["links"]} == set(match["candidates"])
    assert match["outcome"] == "pending" and equipment["remove"] in match["candidates"]
    assert equipment["batteryReading"] is None and equipment["expectedPower"] == "unknown"
    assert d["care"]["manual"] is None and d["care"]["lubricationTask"] is False

if __name__ == "__main__":
    check(json.loads(Path(__file__).with_name("room-trip.json").read_text(encoding="utf-8")))
    print("Shared v1 examples passed")
