"""Find the straight, graspable spans in the JSC IGOAL reference assembly.

Meshes are grouped by spacecraft component, not by individual rail. Weld the
split normals for connectivity, then fit principal axes to each island. The
longitudinal support points give the two ends of the actual extrusion.
"""
import json
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree


def spans(xyz, triangles, russian, rollout):
    near = cKDTree(xyz).query_pairs(.00068, output_type="ndarray")
    start = np.r_[triangles.ravel(), near[:, 0]]
    end = np.r_[np.roll(triangles, 1, axis=1).ravel(), near[:, 1]]
    graph = coo_matrix((np.ones(len(start), np.bool_), (start, end)), shape=(len(xyz), len(xyz)))
    count, labels = connected_components(graph, directed=False)
    selected = np.zeros(count, bool)
    lengths = np.bincount(labels)
    points, short = [], []
    faces = np.bincount(labels[triangles[:, 0]], minlength=count)
    for i, indices in enumerate(np.split(np.argsort(labels), np.cumsum(lengths)[:-1])):
        # The iROSA root and support struts use the full 32-face US
        # extrusion. The two drum crank arms also fit the bounding box.
        if rollout and faces[i] != 32:
            continue
        if len(indices) < 8:
            continue
        p = xyz[indices]
        if np.linalg.norm(np.ptp(p, axis=0)) < .149:
            continue
        p = np.unique(np.round(p.astype(np.float64), 5), axis=0)
        if len(p) < 8:
            continue
        center = p.mean(axis=0)
        _, _, axes = np.linalg.svd(p - center, full_matrices=False)
        local = (p - center) @ axes.T
        spread = np.ptp(local, axis=0)
        length = spread[0]
        width, depth = sorted(spread[1:], reverse=True)
        # Compact US handholds use the full extrusion or the open-ended
        # seven-inch section on the umbilical trays. Append them last
        # so the original span indices, including the CETA grips, survive.
        compact = not russian and (
            (faces[i] == 32 and .149 <= length < .2 and .035 < width < .044 and .018 < depth < .026)
            or (faces[i] == 8 and .174 < length < .181 and .030 < width < .034 and .016 < depth < .021)
        )
        if not compact and (length < .227 or length > 5.1):
            continue
        # Labelled cylindrical handholds have a different section from the
        # US dog-bone profile. Reject standoffs, conduits and box edges.
        if russian:
            if not (.023 < width < .041 and .012 < depth < .039):
                continue
        elif not (.030 < width < .052 and .0137 < depth < .033):
            continue
        middle = center + ((local.min(axis=0) + local.max(axis=0)) * .5) @ axes
        half = axes[0] * length * .5
        (short if compact else points).append(np.round(1000 * np.r_[middle - half, middle + half]).astype(int).tolist())
        selected[i] = not russian
    return points, short, selected[labels[triangles[:, 0]]]


with open(".work/rails.bin", "rb") as source, open(".work/rail-groups.bin", "wb") as masks:
    rails, handles = {}, {}
    for group, russian, rollout in json.load(open(".work/rail-parts.json")):
        vertices, indices = np.fromfile(source, np.int32, 2)
        xyz = np.fromfile(source, np.float32, 3 * vertices).reshape((-1, 3))
        faces = np.fromfile(source, np.uint32, indices).reshape((-1, 3))
        segments, short, mask = spans(xyz, faces, russian, rollout)
        # Keep the existing span indices, including compact lid grips.
        (handles if rollout else rails).setdefault(group, []).extend(segments)
        handles.setdefault(group, []).extend(short)
        mask.tofile(masks)
    for group, extra in handles.items():
        rails[group].extend(extra)
    with open(".work/rail-paths.json", "w") as out:
        json.dump(rails, out)
    print("Handrail spans", sum(map(len, rails.values())))
