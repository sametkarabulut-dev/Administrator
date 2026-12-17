from collections import deque


def unreachable(points, roads, closed, origins=("Bitlis",)):
    """BFS'yi tüm hedeflerden başlat. Hiçbir hedefe ulaşamayanları döndür."""
    neighbors = {name: [] for name in points}
    for road in roads:
        if road["id"] in closed:
            continue
        a, b = road["start"], road["end"]
        neighbors[a].append(b)
        neighbors[b].append(a)

    reached = set(origins)
    queue = deque(origins)
    while queue:
        current = queue.popleft()
        for neighbor in neighbors[current]:
            if neighbor not in reached:
                reached.add(neighbor)
                queue.append(neighbor)

    return [point for point in points if point not in reached]
