"""Build a real Eclipse SUMO Indian-style pedestrian crossing network via netconvert.

Creates:
- cv-engine/simulation/sumo/crossing.nod.xml
- cv-engine/simulation/sumo/crossing.edg.xml
- cv-engine/simulation/sumo/crossing.con.xml
- cv-engine/simulation/sumo/crossing.net.xml   (compiled by netconvert.exe)
- cv-engine/simulation/sumo/crossing.rou.xml   (mixed Indian traffic: moto, auto, car, bus, bicycle, pedestrians)
- cv-engine/simulation/sumo/crossing.sumocfg

Usage:
    python cv-engine/simulation/build_sumo_network.py
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

SUMO_DIR = Path(__file__).resolve().parent / "sumo"


def build_network() -> Path:
    import sumolib  # type: ignore

    SUMO_DIR.mkdir(parents=True, exist_ok=True)
    netconvert = sumolib.checkBinary("netconvert")

    nodes_xml = """<?xml version="1.0" encoding="UTF-8"?>
<nodes>
    <node id="W" x="0.0" y="0.0" type="priority"/>
    <node id="C" x="40.0" y="0.0" type="priority"/>
    <node id="E" x="80.0" y="0.0" type="priority"/>
    <node id="S" x="40.0" y="-26.0" type="priority"/>
    <node id="N" x="40.0" y="26.0" type="priority"/>
</nodes>
"""
    edges_xml = """<?xml version="1.0" encoding="UTF-8"?>
<edges>
    <edge id="W2C" from="W" to="C" numLanes="2" speed="13.89">
        <lane index="0" width="3.2" allow="passenger motorcycle bicycle bus"/>
        <lane index="1" width="3.2" allow="passenger motorcycle bus"/>
    </edge>
    <edge id="C2E" from="C" to="E" numLanes="2" speed="13.89">
        <lane index="0" width="3.2" allow="passenger motorcycle bicycle bus"/>
        <lane index="1" width="3.2" allow="passenger motorcycle bus"/>
    </edge>
    <edge id="E2C" from="E" to="C" numLanes="2" speed="13.89">
        <lane index="0" width="3.2" allow="passenger motorcycle bicycle bus"/>
        <lane index="1" width="3.2" allow="passenger motorcycle bus"/>
    </edge>
    <edge id="C2W" from="C" to="W" numLanes="2" speed="13.89">
        <lane index="0" width="3.2" allow="passenger motorcycle bicycle bus"/>
        <lane index="1" width="3.2" allow="passenger motorcycle bus"/>
    </edge>
    <!-- Pedestrian crossing corridor (North-South sidewalks/crosswalk) -->
    <edge id="S2C" from="S" to="C" numLanes="1" speed="1.6" allow="pedestrian"/>
    <edge id="C2N" from="C" to="N" numLanes="1" speed="1.6" allow="pedestrian"/>
    <edge id="N2C" from="N" to="C" numLanes="1" speed="1.6" allow="pedestrian"/>
    <edge id="C2S" from="C" to="S" numLanes="1" speed="1.6" allow="pedestrian"/>
</edges>
"""
    # Force explicit pedestrian crossing across the East-West carriageway
    # and keep priority unregulated so S04 creates a real pedestrian-motorcycle conflict.
    con_xml = """<?xml version="1.0" encoding="UTF-8"?>
<connections>
    <crossing node="C" edges="W2C C2W" priority="false" width="4.0"/>
    <crossing node="C" edges="E2C C2E" priority="false" width="4.0"/>
</connections>
"""
    nod_path = SUMO_DIR / "crossing.nod.xml"
    edg_path = SUMO_DIR / "crossing.edg.xml"
    con_path = SUMO_DIR / "crossing.con.xml"
    net_path = SUMO_DIR / "crossing.net.xml"
    rou_path = SUMO_DIR / "crossing.rou.xml"
    cfg_path = SUMO_DIR / "crossing.sumocfg"

    nod_path.write_text(nodes_xml, encoding="utf-8")
    edg_path.write_text(edges_xml, encoding="utf-8")
    con_path.write_text(con_xml, encoding="utf-8")

    cmd = [
        netconvert,
        f"--node-files={nod_path}",
        f"--edge-files={edg_path}",
        f"--connection-files={con_path}",
        f"--output-file={net_path}",
        "--offset.disable-normalization=true",
        "--sidewalks.guess=false",
        "--crossings.guess=false",
        "--no-turnarounds=true",
        "--junctions.corner-detail=2",
    ]
    subprocess.run(cmd, check=True)

    # Mixed Indian traffic routes STRICTLY sorted by departure time (SUMO requirement!)
    # Timed so ped_conflict_1 crosses x=40 right as moto_conflict_1 approaches on W2C->C2E.
    routes_xml = """<?xml version="1.0" encoding="UTF-8"?>
<routes>
    <vType id="indian_motorcycle" vClass="motorcycle" length="2.1" width="0.8" maxSpeed="13.5" accel="3.2" decel="4.5" color="239,68,68" jmIgnoreFoeProb="0.9" jmCrossingGap="0.5"/>
    <vType id="indian_autorickshaw" vClass="passenger" length="2.7" width="1.35" maxSpeed="9.5" accel="2.0" decel="3.5" color="234,179,8"/>
    <vType id="indian_car" vClass="passenger" length="4.4" width="1.8" maxSpeed="12.5" accel="2.4" decel="4.0" color="59,130,246"/>
    <vType id="indian_bus" vClass="bus" length="10.2" width="2.45" maxSpeed="9.0" accel="1.3" decel="3.0" color="100,116,139"/>
    <vType id="indian_bicycle" vClass="bicycle" length="1.8" width="0.6" maxSpeed="4.8" accel="1.2" decel="2.5" color="34,197,94"/>
    <vType id="indian_pedestrian" vClass="pedestrian" length="0.45" width="0.45" maxSpeed="1.55" color="249,115,22" jmCrossingGap="0.5"/>

    <route id="ew_main" edges="W2C C2E"/>
    <route id="we_main" edges="E2C C2W"/>

    <!-- Strictly sorted by depart time -->
    <person id="ped_conflict_1" type="indian_pedestrian" depart="0.0" departPos="10.0">
        <walk edges="S2C C2N" speed="1.5"/>
    </person>
    <vehicle id="auto_1" type="indian_autorickshaw" route="ew_main" depart="0.2" departLane="0" departSpeed="6.5"/>
    <person id="ped_2" type="indian_pedestrian" depart="0.4" departPos="9.0">
        <walk edges="S2C C2N" speed="1.45"/>
    </person>
    <vehicle id="car_east_1" type="indian_car" route="we_main" depart="0.6" departLane="1" departSpeed="8.0"/>
    <person id="ped_3" type="indian_pedestrian" depart="0.8" departPos="10.0">
        <walk edges="N2C C2S" speed="1.45"/>
    </person>
    <vehicle id="bus_1" type="indian_bus" route="we_main" depart="1.0" departLane="0" departSpeed="5.5"/>
    <vehicle id="bicycle_1" type="indian_bicycle" route="ew_main" depart="1.4" departLane="0" departSpeed="4.0"/>
    <vehicle id="moto_conflict_1" type="indian_motorcycle" route="ew_main" depart="1.8" departLane="1" departSpeed="10.0"/>
    <person id="ped_4" type="indian_pedestrian" depart="2.0" departPos="8.0">
        <walk edges="S2C C2N" speed="1.4"/>
    </person>
    <vehicle id="car_west_2" type="indian_car" route="ew_main" depart="3.5" departLane="1" departSpeed="7.5"/>
    <vehicle id="moto_2" type="indian_motorcycle" route="we_main" depart="4.2" departLane="0" departSpeed="8.5"/>
    <person id="ped_5" type="indian_pedestrian" depart="4.5" departPos="10.0">
        <walk edges="N2C C2S" speed="1.5"/>
    </person>
    <vehicle id="car_3" type="indian_car" route="ew_main" depart="6.0" departLane="0" departSpeed="8.0"/>
</routes>
"""
    rou_path.write_text(routes_xml, encoding="utf-8")

    sumocfg_xml = """<?xml version="1.0" encoding="UTF-8"?>
<configuration>
    <input>
        <net-file value="crossing.net.xml"/>
        <route-files value="crossing.rou.xml"/>
    </input>
    <time>
        <begin value="0"/>
        <end value="18"/>
        <step-length value="0.2"/>
    </time>
    <processing>
        <pedestrian.model value="nonInteracting"/>
        <collision.action value="warn"/>
    </processing>
</configuration>
"""
    cfg_path.write_text(sumocfg_xml, encoding="utf-8")
    print(f"SUMO network compiled: {net_path}")
    print(f"SUMO routes written:   {rou_path}")
    print(f"SUMO config written:   {cfg_path}")
    return cfg_path


if __name__ == "__main__":
    try:
        build_network()
    except Exception as exc:
        print(f"ERROR building SUMO network: {exc}", file=sys.stderr)
        sys.exit(1)
