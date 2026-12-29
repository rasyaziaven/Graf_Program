import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { Edge, Vertex } from '../types/graph';
import { getAdjacencyList, getDegrees, verifyHandshaking } from '../lib/graphMath';

interface RepresentationsPanelProps {
  vertices: Vertex[];
  edges: Edge[];
  directed: boolean;
}

export const RepresentationsPanel: React.FC<RepresentationsPanelProps> = ({
  vertices,
  edges,
  directed,
}) => {
  const adjList = getAdjacencyList(vertices, edges, directed);
  const degrees = getDegrees(vertices, edges, directed);
  const handshaking = verifyHandshaking(vertices, edges, directed);

  const vertexLabelMap = new Map<string, string>();
  vertices.forEach((v) => vertexLabelMap.set(v.id, v.label));

  return (
    <div>
      <div className="rep-section">
        <h3 className="rep-heading">Derajat Simpul &amp; Handshaking</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Simpul</th>
              {directed ? (
                <>
                  <th>deg⁻ (Masuk)</th>
                  <th>deg⁺ (Keluar)</th>
                </>
              ) : (
                <th>deg(v)</th>
              )}
              <th>Tetangga</th>
            </tr>
          </thead>
          <tbody>
            {degrees.map((row) => (
              <tr key={row.vertexId}>
                <td className="mono">
                  <strong>{row.label}</strong>
                </td>
                {directed ? (
                  <>
                    <td className="mono">{row.inDegree}</td>
                    <td className="mono">{row.outDegree}</td>
                  </>
                ) : (
                  <td className="mono">{row.degree}</td>
                )}
                <td className="mono">
                  {row.neighbors.length > 0 ? `{${row.neighbors.join(', ')}}` : '∅'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="badge-valid">
          <CheckCircle2 size={13} />
          {directed
            ? `Σ deg⁻ = ${handshaking.totalInDegree}, Σ deg⁺ = ${handshaking.totalOutDegree}, |E| = ${handshaking.edgeCount}`
            : `Σ deg(v) = ${handshaking.totalDegree} = 2 × ${handshaking.edgeCount} = 2|E|`}
        </div>
      </div>

      <div className="rep-section">
        <h3 className="rep-heading">Daftar Ketetanggaan (Adjacency List)</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '90px' }}>{directed ? 'Awal' : 'Simpul'}</th>
              <th>{directed ? 'Simpul Tujuan' : 'Simpul Tetangga'}</th>
            </tr>
          </thead>
          <tbody>
            {adjList.map(({ vertex, neighbors }) => (
              <tr key={vertex.id}>
                <td className="mono">
                  <strong>{vertex.label}</strong>
                </td>
                <td className="mono">
                  {neighbors.length > 0 ? neighbors.join(', ') : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rep-section">
        <h3 className="rep-heading">Daftar Sisi (Edge List)</h3>
        {edges.length === 0 ? (
          <div className="empty-state">Belum ada sisi pada graf.</div>
        ) : (
          <div className="edge-chips">
            {edges.map((e) => {
              const u = vertexLabelMap.get(e.from) ?? e.from;
              const v = vertexLabelMap.get(e.to) ?? e.to;
              return (
                <span key={e.id} className="edge-chip">
                  {directed ? `(${u}, ${v})` : `{${u}, ${v}}`}
                </span>
              );
            })}
          </div>
        )}
      </div>

      <div className="rep-section">
        <h3 className="rep-heading">Catatan Terminologi (Matdisk vs Struktur Data)</h3>
        <div className="term-box">
          Di materi <strong>Matdisk (Graf II hal. 25)</strong>, istilah <em>path</em> berarti{' '}
          <strong>walk</strong> (sisi &amp; simpul boleh berulang) dan inilah yang dihitung oleh rumus{' '}
          <strong>(Aʳ)ᵢⱼ</strong>. Di materi <strong>Struktur Data (hal. 13)</strong>, istilah{' '}
          <em>path</em> berarti jalur tanpa simpul berulang.
        </div>
      </div>
    </div>
  );
};
