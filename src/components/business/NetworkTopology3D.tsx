import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useSecurityStore } from "../../stores/securityStore";
import type { AttackEvent, SecurityNode } from "../../types/security";

const nodeColors: Record<SecurityNode["kind"], number> = {
  "core-server": 0x38bdf8,
  "cowrie-honeypot": 0xf97316,
  "dionaea-honeypot": 0xa78bfa,
  "edge-gateway": 0x22c55e
};

interface Flight {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  progress: number;
}

export function NetworkTopology3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const nodes = useSecurityStore((state) => state.nodes);
  const latestEvents = useSecurityStore((state) => state.latestEvents);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const selectedNode = useMemo(() => nodes.find((node) => node.id === selectedNodeId) ?? null, [nodes, selectedNodeId]);
  const latestEventsRef = useRef<AttackEvent[]>([]);
  const sceneNodesRef = useRef<SecurityNode[]>(nodes);
  latestEventsRef.current = latestEvents;

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x06111f, 0.06);

    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
    camera.position.set(0, 4.4, 8.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.append(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    scene.add(new THREE.AmbientLight(0x6ee7ff, 0.6));
    const point = new THREE.PointLight(0x22d3ee, 2.6, 20);
    point.position.set(0, 4, 3);
    scene.add(point);

    const grid = new THREE.GridHelper(9, 24, 0x155e75, 0x123044);
    grid.position.y = -1.2;
    group.add(grid);

    const nodeMeshes = new Map<string, THREE.Mesh>();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const flights: Flight[] = [];

    sceneNodesRef.current.forEach((node) => {
      const geometry =
        node.kind === "core-server" ? new THREE.IcosahedronGeometry(0.42, 1) : new THREE.SphereGeometry(0.28, 32, 32);
      const material = new THREE.MeshStandardMaterial({
        color: nodeColors[node.kind],
        emissive: nodeColors[node.kind],
        emissiveIntensity: node.kind.includes("honeypot") ? 0.75 : 0.45,
        metalness: 0.45,
        roughness: 0.22
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...node.position);
      mesh.userData.nodeId = node.id;
      group.add(mesh);
      nodeMeshes.set(node.id, mesh);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.52, 48),
        new THREE.MeshBasicMaterial({ color: nodeColors[node.kind], transparent: true, opacity: 0.25, side: THREE.DoubleSide })
      );
      halo.position.copy(mesh.position);
      halo.rotation.x = Math.PI / 2;
      group.add(halo);
    });

    const lineMaterial = new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35 });
    const links = [
      ["core-api", "core-db"],
      ["core-api", "edge-gw"],
      ["edge-gw", "cowrie-a"],
      ["edge-gw", "cowrie-b"],
      ["edge-gw", "dionaea-a"],
      ["core-db", "dionaea-a"]
    ];
    links.forEach(([a, b]) => {
      const from = nodeMeshes.get(a);
      const to = nodeMeshes.get(b);
      if (!from || !to) return;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from.position, to.position]), lineMaterial);
      group.add(line);
    });

    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    const spawnFlight = (event: AttackEvent) => {
      const target = nodeMeshes.get(event.targetNodeId);
      if (!target) return;
      const angle = Math.random() * Math.PI * 2;
      const from = new THREE.Vector3(Math.cos(angle) * 5.8, 1.7 + Math.random() * 1.6, Math.sin(angle) * 5.8);
      const to = target.position.clone();
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 16, 16),
        new THREE.MeshBasicMaterial({ color: event.severity === "critical" ? 0xef4444 : 0xf97316 })
      );
      mesh.position.copy(from);
      group.add(mesh);
      flights.push({ mesh, from, to, progress: 0 });
    };

    let lastEventIds = new Set<string>();
    let animationId = 0;
    const resizeObserver = new ResizeObserver(() => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    });
    resizeObserver.observe(container);

    const animate = () => {
      latestEventsRef.current.forEach((event) => {
        if (!lastEventIds.has(event.id)) spawnFlight(event);
      });
      lastEventIds = new Set(latestEventsRef.current.map((event) => event.id));

      group.rotation.y += 0.0015;
      nodeMeshes.forEach((mesh) => {
        mesh.rotation.x += 0.006;
        mesh.rotation.y += 0.009;
      });

      for (let index = flights.length - 1; index >= 0; index -= 1) {
        const flight = flights[index];
        flight.progress += 0.025;
        flight.mesh.position.lerpVectors(flight.from, flight.to, flight.progress);
        if (flight.progress >= 1) {
          group.remove(flight.mesh);
          flight.mesh.geometry.dispose();
          flights.splice(index, 1);
        }
      }

      renderer.render(scene, camera);
      animationId = requestAnimationFrame(animate);
    };

    const onPointerDown = (event: PointerEvent) => {
      isDragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!isDragging) return;
      group.rotation.y += (event.clientX - lastX) * 0.006;
      group.rotation.x += (event.clientY - lastY) * 0.004;
      lastX = event.clientX;
      lastY = event.clientY;
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onWheel = (event: WheelEvent) => {
      camera.position.z = THREE.MathUtils.clamp(camera.position.z + event.deltaY * 0.006, 4.8, 13);
    };

    const onClick = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects([...nodeMeshes.values()])[0];
      setSelectedNodeId(hit ? hit.object.userData.nodeId : null);
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel);
    renderer.domElement.addEventListener("click", onClick);
    animate();

    return () => {
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      renderer.domElement.removeEventListener("click", onClick);
      container.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={containerRef} className="topology">
      <div className="topology__legend">
        <span>核心业务</span>
        <span>Cowrie SSH 蜜罐</span>
        <span>Dionaea 捕获节点</span>
      </div>
      {selectedNode ? (
        <aside className="node-card">
          <h3>{selectedNode.name}</h3>
          <p>{selectedNode.kind}</p>
          <dl>
            <div>
              <dt>CPU</dt>
              <dd>{selectedNode.cpu.toFixed(1)}%</dd>
            </div>
            <div>
              <dt>内存</dt>
              <dd>{selectedNode.memory.toFixed(1)}%</dd>
            </div>
            <div>
              <dt>连接数</dt>
              <dd>{selectedNode.connections}</dd>
            </div>
          </dl>
        </aside>
      ) : null}
    </div>
  );
}
