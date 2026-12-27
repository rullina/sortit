"""Enumerate storage policies for a synthetic room. No personal data or packages."""
from itertools import combinations
from collections import Counter

# Six distinct small, cased accessories. Each tray has two equal compartments.
TYPE = (("receiver", "recorder"), ("usb", "audio"), ("head", "plate"))
KIT = (("receiver", "audio"), ("recorder", "usb"), ("head", "plate"))
ITEMS = sorted(x for pair in TYPE for x in pair)

def layouts(items):
    """All unlabeled partitions into pairs, with no order within a pair."""
    if not items:
        yield ()
        return
    first, *rest = items
    for other in rest:
        for suffix in layouts([x for x in rest if x != other]):
            yield ((first, other),) + suffix

def visits(layout, batches):
    return sum(bool(set(pair).intersection(batch)) for pair in layout for batch in batches)

def cycle(layout, out, back):
    return visits(layout, out) + visits(layout, back)

def main():
    options = list(layouts(ITEMS))
    assert len(options) == len(set(options)) == 15
    assert all(sorted(x for pair in g for x in pair) == ITEMS for g in options)
    print("case | type | kit | best | tied best")
    # Separate trip legs. Vary retrieval and return grouping separately.
    for name, out, back, expected in [
        ("shoots", KIT*10, KIT*10, (100, 60, 60)),
        ("maintenance", TYPE*10, TYPE*10, (60, 100, 60)),
        ("shoot then sort by type", KIT*10, TYPE*10, (80, 80, 80)),
        ("everything together", [ITEMS]*10, [ITEMS]*10, (60, 60, 60)),
    ]:
        for batches in (out, back):
            assert Counter(x for batch in batches for x in batch) == Counter({x:10 for x in ITEMS})
        costs = [cycle(g, out, back) for g in options]
        result = cycle(TYPE, out, back), cycle(KIT, out, back), min(costs)
        assert result == expected
        print(name, *result, costs.count(min(costs)), sep=" | ")
    # Vary the mix. One round uses each item exactly once on each leg.
    for k in range(11):
        batches = KIT*k + TYPE*(10-k)
        by_type, by_kit = [cycle(g, batches, batches) for g in (TYPE, KIT)]
        assert by_type - by_kit == 8*k - 40
        assert min(cycle(g,batches,batches) for g in options) == min(by_type, by_kit)
    # Check the one-batch count independently, using a tray lookup.
    for g in options:
        lookup = {x:i for i,pair in enumerate(g) for x in pair}
        for count in range(1, 7):
            for batch in combinations(ITEMS, count):
                assert visits(g, [batch]) == len({lookup[x] for x in batch})
    print("11 mixtures and 945 individual batch checks passed")

if __name__ == "__main__":
    main()
