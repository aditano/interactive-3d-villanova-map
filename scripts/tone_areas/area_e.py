"""Area E: the pedestrian bridge from the church over the light-rail tracks.

web/site.js draws the structure (RAIL_SPAN); this module lays the walk graph
on the same centreline and adds the sidewalk DVRPC 2025 shows between the
Wildcat Path crossing and Stanford Hall's west door.
"""
from __future__ import annotations

from tone_areas.common import *  # noqa: F403

K = bs.CHURCH
# Mirrors RAIL_SPAN in web/site.js.
DECK = [(2.4, -201.7), (2.5, -208), (2.6, -214), (2.6, -221.5), (2.6, -228)]
SOUTH = [(4.6, -228), (16.6, -228), (16.6, -233.4)]
NORTH = [(-1.6, -204.5), (-1.6, -215.5)]
# Stanford approach in the frame of the South Campus Lot's west arm.
S = Frame.deg(93.3, 443.8, -29.68)
APPROACH = [(-12.9, 4.0), (-11.5, 9.0), (8.0, 9.0), (10.5, 11.0), (11.0, 17.0), (8.5, 24.0), (8.0, 29.5),
            (14.0, 34.5), (22.0, 39.0), (29.4, 44.8)]


def build(cx):
    G = cx.C["graph"]
    W = lambda seq: [K.w(u, v) for u, v in seq]
    gone = {427, 441, 435, 434, 433, 450, 455, 456, 457, 2588, 2589}
    G["edges"] = [e for e in G["edges"] if e["a"] not in gone and e["b"] not in gone and {e["a"], e["b"]} != {449, 451}]
    deck = W(DECK)
    head = cx.chain(428, deck[1:2])
    cx.chain(head, deck[2:] + W(SOUTH), 451)
    cx.chain(head, W(NORTH), 426)
    cx.link(451, 449)

    for i in (672695721, 672695722, 672695723, 672695725, 27030792):
        cx.drop([cx.path(i)], "paths")
    cx.path(672695726)["pts"] = pts(deck + W(SOUTH), close=False)
    cx.path(672695724)["pts"] = pts(W([NORTH[1], (-5.3, -209.4)]), close=False)
    cx.add_path(W(NORTH), "Station stair", 2.2, cls="steps")
    cx.add_path(W([SOUTH[-1], (7.7, -233.4)]), "Bridge stairs walk", 2.0)

    x = next(x for x in cx.X["crossings"] if x["id"] == "bridge-lancaster")
    x["pts"] = flat(pairs(x["pts"])[:5] + deck[1:] + W(SOUTH))
    x["osm"] = x["osm"] + ["way/672695726"]
    x["note"] = "Lancaster Avenue pedestrian bridge (bridge=yes, layer=1), continued over the light-rail tracks."
    cx.clear.append(LineString(deck + W(SOUTH)).buffer(3.5))
    cx.nolamp.append(LineString(deck + W(SOUTH)).buffer(4))

    # Sidewalk from the lot entrance around Stanford's west wing.
    walk = [cx.node(1093), *fline(S, APPROACH[:-1]), cx.node(1423)]
    cx.add_path(walk, "Stanford west walk", 2.0)
    cx.chain(1093, walk[1:-1], 1423)
    cx.crossing("aer-stanford-entrance", S.w(-12.9, -5.5), S.w(-12.9, 4.0), 27925464,
                "Walk from the Wildcat Path crossing over the South Campus Lot entrance to Stanford Hall.", "none", "unmarked")
    cx.info["e"] = {"deck": flat(deck), "south_stair": flat(W(SOUTH))}
