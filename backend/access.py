from collections import deque


def unreachable(points, roads, closed, origin="Bitlis"):
    """Açık çift yönlü bağlantılarda merkezden BFS ile erişimi bul."""
    neighbors = {name: [] for name in points}
    for road in roads:
        if road["id"] in closed:
            continue
        a, b = road["start"], road["end"]
        neighbors[a].append(b)
        neighbors[b].append(a)

    reached = {origin}
    queue = deque([origin])
    while queue:
        current = queue.popleft()
        for neighbor in neighbors[current]:
            if neighbor not in reached:
                reached.add(neighbor)
                queue.append(neighbor)

    return sorted(set(points) - reached)
