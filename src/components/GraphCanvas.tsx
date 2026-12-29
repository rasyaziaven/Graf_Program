import React, { useMemo, useRef, useState } from 'react';
import { Link2, MousePointer2, PlusCircle, Trash2 } from 'lucide-react';
import type { EditorTool, Edge, PathSequence, Vertex } from '../types/graph';

interface GraphCanvasProps {
  vertices: Vertex[];
  edges: Edge[];
  directed: boolean;
  tool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  onDirectedChange: (directed: boolean) => void;
  onMoveVertex: (id: string, x: number, y: number) => void;
  onAddVertex: (x: number, y: number) => void;
  onAddEdge: (from: string, to: string) => void;
  onDeleteVertex: (id: string) => void;
  onDeleteEdge: (id: string) => void;
  startId: string;
  endId: string;
  activePath: PathSequence | null;
  componentCount: number;
}

const NODE_RADIUS = 20;
const SVG_W = 620;
const SVG_H = 430;

function computeEdgePath(
  _edge: Edge,
  from: Vertex,
  to: Vertex,
  groupIndex: number,
  groupTotal: number,
  isDirected: boolean,
  centroid: { x: number; y: number }
): { d: string; labelX: number; labelY: number } {
  // Self-loop
  if (from.id === to.id) {
    const dx = from.x - centroid.x;
    const dy = from.y - centroid.y;
    const baseAngle =
      Math.abs(dx) < 2 && Math.abs(dy) < 2 ? -Math.PI / 2 : Math.atan2(dy, dx);
    const loopSpread = 0.55;
    const r = 46 + groupIndex * 16;
    const a1 = baseAngle - loopSpread;
    const a2 = baseAngle + loopSpread;
    const sx = from.x + NODE_RADIUS * Math.cos(a1);
    const sy = from.y + NODE_RADIUS * Math.sin(a1);
    const ex = from.x + (NODE_RADIUS + (isDirected ? 5 : 0)) * Math.cos(a2);
    const ey = from.y + (NODE_RADIUS + (isDirected ? 5 : 0)) * Math.sin(a2);
    const c1x = from.x + r * Math.cos(a1 - 0.15);
    const c1y = from.y + r * Math.sin(a1 - 0.15);
    const c2x = from.x + r * Math.cos(a2 + 0.15);
    const c2y = from.y + r * Math.sin(a2 + 0.15);
    return {
      d: `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`,
      labelX: from.x + (r + 2) * Math.cos(baseAngle),
      labelY: from.y + (r + 2) * Math.sin(baseAngle),
    };
  }

  // Canonical order for symmetric offset
  const isCanonical = from.id < to.id;
  const p1 = isCanonical ? from : to;
  const p2 = isCanonical ? to : from;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  // Center the curves evenly
  const step = 30;
  const offset = (groupIndex - (groupTotal - 1) / 2) * step;

  const midX = (from.x + to.x) / 2 + nx * offset;
  const midY = (from.y + to.y) / 2 + ny * offset;

  // Offset endpoints so arrowheads touch circle border cleanly
  const vStartX = midX - from.x;
  const vStartY = midY - from.y;
  const lenStart = Math.hypot(vStartX, vStartY) || 1;
  const sx = from.x + (vStartX / lenStart) * NODE_RADIUS;
  const sy = from.y + (vStartY / lenStart) * NODE_RADIUS;

  const vEndX = midX - to.x;
  const vEndY = midY - to.y;
  const lenEnd = Math.hypot(vEndX, vEndY) || 1;
  const endPad = isDirected ? NODE_RADIUS + 4 : NODE_RADIUS;
  const ex = to.x + (vEndX / lenEnd) * endPad;
  const ey = to.y + (vEndY / lenEnd) * endPad;

  // Quadratic Bezier midpoint at t = 0.5
  const labelX = 0.25 * sx + 0.5 * midX + 0.25 * ex;
  const labelY = 0.25 * sy + 0.5 * midY + 0.25 * ey;

  if (Math.abs(offset) < 0.5) {
    return {
      d: `M ${sx} ${sy} L ${ex} ${ey}`,
      labelX,
      labelY,
    };
  }

  return {
    d: `M ${sx} ${sy} Q ${midX} ${midY} ${ex} ${ey}`,
    labelX,
    labelY,
  };
}

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  vertices,
  edges,
  directed,
  tool,
  onToolChange,
  onDirectedChange,
  onMoveVertex,
  onAddVertex,
  onAddEdge,
  onDeleteVertex,
  onDeleteEdge,
  startId,
  endId,
  activePath,
  componentCount,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [edgeSourceId, setEdgeSourceId] = useState<string | null>(null);

  const vertexMap = useMemo(() => {
    const map = new Map<string, Vertex>();
    vertices.forEach((v) => map.set(v.id, v));
    return map;
  }, [vertices]);

  const centroid = useMemo(() => {
    if (vertices.length === 0) return { x: SVG_W / 2, y: SVG_H / 2 };
    const sx = vertices.reduce((sum, v) => sum + v.x, 0);
    const sy = vertices.reduce((sum, v) => sum + v.y, 0);
    return { x: sx / vertices.length, y: sy / vertices.length };
  }, [vertices]);

  const activeEdgeSteps = useMemo(() => {
    const map = new Map<string, number[]>();
    if (!activePath) return map;
    activePath.edgeIds.forEach((edgeId, idx) => {
      const list = map.get(edgeId) ?? [];
      list.push(idx + 1);
      map.set(edgeId, list);
    });
    return map;
  }, [activePath]);

  const activeEdgeSet = useMemo(() => {
    return new Set(activePath?.edgeIds ?? []);
  }, [activePath]);

  const activeVertexSet = useMemo(() => {
    return new Set(activePath?.vertexIds ?? []);
  }, [activePath]);

  const edgeGeometries = useMemo(() => {
    const groups = new Map<string, Edge[]>();
    for (const edge of edges) {
      const key =
        edge.from < edge.to ? `${edge.from}|${edge.to}` : `${edge.to}|${edge.from}`;
      const list = groups.get(key) ?? [];
      list.push(edge);
      groups.set(key, list);
    }

    const result: Array<{
      edge: Edge;
      d: string;
      labelX: number;
      labelY: number;
      isParallel: boolean;
    }> = [];

    groups.forEach((groupEdges) => {
      groupEdges.forEach((edge, idx) => {
        const from = vertexMap.get(edge.from);
        const to = vertexMap.get(edge.to);
        if (!from || !to) return;
        const geom = computeEdgePath(
          edge,
          from,
          to,
          idx,
          groupEdges.length,
          directed,
          centroid
        );
        result.push({
          edge,
          ...geom,
          isParallel: groupEdges.length > 1,
        });
      });
    });

    return result;
  }, [edges, vertexMap, directed, centroid]);

  const getSvgCoords = (e: React.PointerEvent | React.MouseEvent) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: Math.max(30, Math.min(SVG_W - 30, ((e.clientX - rect.left) / rect.width) * SVG_W)),
      y: Math.max(30, Math.min(SVG_H - 30, ((e.clientY - rect.top) / rect.height) * SVG_H)),
    };
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.target !== svgRef.current) return;
    if (tool === 'add-vertex') {
      const pt = getSvgCoords(e);
      onAddVertex(Math.round(pt.x), Math.round(pt.y));
    } else if (tool === 'add-edge') {
      setEdgeSourceId(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId) return;
    const pt = getSvgCoords(e);
    onMoveVertex(draggingId, Math.round(pt.x), Math.round(pt.y));
  };

  const handlePointerUp = () => {
    setDraggingId(null);
  };

  const handleNodePointerDown = (e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    if (tool === 'select') {
      setDraggingId(id);
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
  };

  const handleNodeClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (tool === 'delete') {
      onDeleteVertex(id);
      return;
    }
    if (tool === 'add-edge') {
      if (!edgeSourceId) {
        setEdgeSourceId(id);
      } else {
        onAddEdge(edgeSourceId, id);
        setEdgeSourceId(null);
      }
    }
  };

  const handleEdgeClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (tool === 'delete') {
      onDeleteEdge(id);
    }
  };

  const hintText = useMemo(() => {
    if (tool === 'add-vertex') return 'Klik area kosong di kanvas untuk menambah simpul baru.';
    if (tool === 'add-edge') {
      return edgeSourceId
        ? `Pilih simpul tujuan dari "${vertexMap.get(edgeSourceId)?.label ?? edgeSourceId}" (klik simpul sama untuk loop).`
        : 'Klik simpul asal, lalu klik simpul tujuan untuk membuat sisi.';
    }
    if (tool === 'delete') return 'Klik simpul atau sisi yang ingin dihapus.';
    return 'Seret simpul untuk merapikan posisi. Gunakan menu alat untuk mengubah graf.';
  }, [tool, edgeSourceId, vertexMap]);

  return (
    <section className="panel" aria-label="Kanvas graf interaktif">
      <div className="canvas-toolbar">
        <div className="tool-row" role="toolbar" aria-label="Alat penyunting graf">
          <button
            type="button"
            className={`tool-btn ${tool === 'select' ? 'active' : ''}`}
            onClick={() => {
              onToolChange('select');
              setEdgeSourceId(null);
            }}
          >
            <MousePointer2 size={14} />
            Geser
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'add-vertex' ? 'active' : ''}`}
            onClick={() => {
              onToolChange('add-vertex');
              setEdgeSourceId(null);
            }}
          >
            <PlusCircle size={14} />
            Simpul
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'add-edge' ? 'active' : ''}`}
            onClick={() => {
              onToolChange('add-edge');
              setEdgeSourceId(null);
            }}
          >
            <Link2 size={14} />
            Sisi
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'delete' ? 'active' : ''}`}
            onClick={() => {
              onToolChange('delete');
              setEdgeSourceId(null);
            }}
          >
            <Trash2 size={14} />
            Hapus
          </button>
        </div>

        <div className="segmented" role="group" aria-label="Arah graf">
          <button
            type="button"
            className={`seg-btn ${!directed ? 'active' : ''}`}
            onClick={() => onDirectedChange(false)}
          >
            Tak Berarah
          </button>
          <button
            type="button"
            className={`seg-btn ${directed ? 'active' : ''}`}
            onClick={() => onDirectedChange(true)}
          >
            Berarah
          </button>
        </div>
      </div>

      <div className="canvas-wrap">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="graph-svg"
          onClick={handleSvgClick}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <defs>
            <marker
              id="arrow-default"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#445368" />
            </marker>
            <marker
              id="arrow-active"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 9 5 L 0 9 z" fill="#b37e14" />
            </marker>
          </defs>

          {/* Edges */}
          {edgeGeometries.map(({ edge, d }) => {
            const isHighlighted = activeEdgeSet.has(edge.id);
            const dim = activePath !== null && !isHighlighted;
            return (
              <g key={edge.id}>
                {/* Hit target */}
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="14"
                  className="graph-edge"
                  onClick={(e) => handleEdgeClick(e, edge.id)}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={isHighlighted ? '#b37e14' : '#445368'}
                  strokeWidth={isHighlighted ? 3.2 : 1.75}
                  opacity={dim ? 0.28 : 1}
                  markerEnd={
                    directed
                      ? isHighlighted
                        ? 'url(#arrow-active)'
                        : 'url(#arrow-default)'
                      : undefined
                  }
                  pointerEvents="none"
                />
              </g>
            );
          })}

          {/* Step Badges (rendered above all edges so crossings never overlap badges) */}
          {activePath &&
            edgeGeometries.map(({ edge, labelX, labelY }) => {
              const steps = activeEdgeSteps.get(edge.id);
              if (!steps || steps.length === 0) return null;
              const badgeText = steps.join(',');
              const pillW = Math.max(18, badgeText.length * 6.5 + 8);
              return (
                <g key={`badge-${edge.id}`} pointerEvents="none">
                  <rect
                    x={labelX - pillW / 2}
                    y={labelY - 9}
                    width={pillW}
                    height={18}
                    rx={9}
                    fill="#ffffff"
                    stroke="#b37e14"
                    strokeWidth="1.5"
                  />
                  <text
                    x={labelX}
                    y={labelY + 3.5}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#8f630c"
                  >
                    {badgeText}
                  </text>
                </g>
              );
            })}

          {/* Vertices */}
          {vertices.map((vertex) => {
            const isStart = vertex.id === startId;
            const isEnd = vertex.id === endId;
            const isSelectedEdgeSource = vertex.id === edgeSourceId;
            const isInActivePath = activeVertexSet.has(vertex.id);

            let fill = '#ffffff';
            let stroke = '#0f2140';
            let textColor = '#0f2140';
            let strokeWidth = 2;

            if (isStart && isEnd) {
              fill = '#0f2140';
              stroke = '#b37e14';
              textColor = '#ffffff';
              strokeWidth = 3.5;
            } else if (isStart) {
              fill = '#0f2140';
              stroke = '#0f2140';
              textColor = '#ffffff';
            } else if (isEnd) {
              fill = '#b37e14';
              stroke = '#8f630c';
              textColor = '#ffffff';
            } else if (isInActivePath) {
              fill = '#f9f0d9';
              stroke = '#b37e14';
              strokeWidth = 2.5;
            }

            if (isSelectedEdgeSource) {
              stroke = '#b37e14';
              strokeWidth = 3.5;
            }

            return (
              <g
                key={vertex.id}
                className="graph-node"
                onPointerDown={(e) => handleNodePointerDown(e, vertex.id)}
                onClick={(e) => handleNodeClick(e, vertex.id)}
              >
                <circle
                  cx={vertex.x}
                  cy={vertex.y}
                  r={NODE_RADIUS}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                />
                <text
                  x={vertex.x}
                  y={vertex.y + 4.5}
                  textAnchor="middle"
                  fontSize="13.5"
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                  fill={textColor}
                  pointerEvents="none"
                >
                  {vertex.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="canvas-footer">
        <span>{hintText}</span>
        <span className="canvas-stats">
          |V|={vertices.length} · |E|={edges.length} · Komponen={componentCount}
        </span>
      </div>
    </section>
  );
};
