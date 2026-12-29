import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { GRAPH_PRESETS } from './data/presets';
import { GraphCanvas } from './components/GraphCanvas';
import { MatrixViewer } from './components/MatrixViewer';
import { PathList } from './components/PathList';
import { RepresentationsPanel } from './components/RepresentationsPanel';
import { CustomGraphModal } from './components/CustomGraphModal';
import {
  buildAdjacencyMatrix,
  computeMatrixPowers,
  edgesFromMatrix,
  enumeratePaths,
  getComponentCount,
} from './lib/graphMath';
import type { EditorTool, Edge, PathMode, Vertex } from './types/graph';

type ActiveTab = 'matrix' | 'paths' | 'repr';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

function nextVertexLabel(vertices: Vertex[]): string {
  const used = new Set(vertices.map((v) => v.label));
  for (const ch of LETTERS) {
    if (!used.has(ch)) return ch;
  }
  let n = 1;
  while (used.has(`v${n}`)) n += 1;
  return `v${n}`;
}

export function App(): React.ReactElement {
  const initialPreset = GRAPH_PRESETS[0];

  const [presetId, setPresetId] = useState<string>(initialPreset.id);
  const [directed, setDirected] = useState<boolean>(initialPreset.directed);
  const [vertices, setVertices] = useState<Vertex[]>(initialPreset.vertices);
  const [edges, setEdges] = useState<Edge[]>(initialPreset.edges);

  const [tool, setTool] = useState<EditorTool>('select');
  const [startId, setStartId] = useState<string>(initialPreset.defaultStart);
  const [endId, setEndId] = useState<string>(initialPreset.defaultEnd);
  const [length, setLength] = useState<number>(initialPreset.defaultLength);
  const [mode, setMode] = useState<PathMode>('walk');

  const [activeTab, setActiveTab] = useState<ActiveTab>('matrix');
  const [selectedPathIndex, setSelectedPathIndex] = useState<number | null>(null);
  const [isCustomOpen, setIsCustomOpen] = useState<boolean>(false);
  const [customNote, setCustomNote] = useState<{ source: string; description: string } | null>(
    null
  );

  const currentPreset = useMemo(
    () => GRAPH_PRESETS.find((p) => p.id === presetId) ?? null,
    [presetId]
  );

  const loadPreset = (id: string) => {
    const preset = GRAPH_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setPresetId(preset.id);
    setCustomNote(null);
    setDirected(preset.directed);
    setVertices(preset.vertices.map((v) => ({ ...v })));
    setEdges(preset.edges.map((e) => ({ ...e })));
    setStartId(preset.defaultStart);
    setEndId(preset.defaultEnd);
    setLength(preset.defaultLength);
    setSelectedPathIndex(null);
  };

  const handleApplyCustomGraph = (data: {
    name: string;
    description: string;
    directed: boolean;
    vertices: Vertex[];
    edges: Edge[];
    startId: string;
    endId: string;
    length: number;
  }) => {
    setPresetId('custom');
    setCustomNote({ source: data.name, description: data.description });
    setDirected(data.directed);
    setVertices(data.vertices);
    setEdges(data.edges);
    setStartId(data.startId);
    setEndId(data.endId);
    setLength(data.length);
    setSelectedPathIndex(null);
    setActiveTab('matrix');
    setIsCustomOpen(false);
  };

  const handleReset = () => {
    if (presetId === 'custom') {
      loadPreset(GRAPH_PRESETS[0].id);
      return;
    }
    loadPreset(presetId);
  };

  const handleMoveVertex = (id: string, x: number, y: number) => {
    setVertices((prev) => prev.map((v) => (v.id === id ? { ...v, x, y } : v)));
  };

  const handleAddVertex = (x: number, y: number) => {
    const label = nextVertexLabel(vertices);
    const id = `${label}_${Date.now().toString(36)}`;
    const newVertex: Vertex = { id, label, x, y };
    setVertices((prev) => [...prev, newVertex]);
    if (!startId) setStartId(id);
    if (!endId) setEndId(id);
    setSelectedPathIndex(null);
  };

  const handleAddEdge = (from: string, to: string) => {
    const newEdge: Edge = {
      id: `e_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      from,
      to,
    };
    setEdges((prev) => [...prev, newEdge]);
    setSelectedPathIndex(null);
  };

  const handleDeleteVertex = (id: string) => {
    setVertices((prev) => {
      const next = prev.filter((v) => v.id !== id);
      if (startId === id) setStartId(next[0]?.id ?? '');
      if (endId === id) setEndId(next[next.length - 1]?.id ?? '');
      return next;
    });
    setEdges((prev) => prev.filter((e) => e.from !== id && e.to !== id));
    setSelectedPathIndex(null);
  };

  const handleDeleteEdge = (id: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== id));
    setSelectedPathIndex(null);
  };

  const handleApplyMatrix = (matrix: number[][]) => {
    const rebuilt = edgesFromMatrix(vertices, matrix, directed);
    setEdges(rebuilt);
    setSelectedPathIndex(null);
  };

  const adjMatrix = useMemo(
    () => buildAdjacencyMatrix(vertices, edges, directed),
    [vertices, edges, directed]
  );

  const matrixPowers = useMemo(
    () => computeMatrixPowers(adjMatrix, Math.max(1, length)),
    [adjMatrix, length]
  );

  const startIdx = vertices.findIndex((v) => v.id === startId);
  const endIdx = vertices.findIndex((v) => v.id === endId);

  const startLabel = vertices[startIdx]?.label ?? '-';
  const endLabel = vertices[endIdx]?.label ?? '-';

  const enumeration = useMemo(
    () =>
      enumeratePaths(
        vertices,
        edges,
        directed,
        startId,
        endId,
        length,
        mode,
        150
      ),
    [vertices, edges, directed, startId, endId, length, mode]
  );

  const componentCount = useMemo(
    () => getComponentCount(vertices, edges),
    [vertices, edges]
  );

  const walkCountBigInt =
    startIdx !== -1 && endIdx !== -1
      ? matrixPowers[length]?.[startIdx]?.[endIdx] ?? 0n
      : 0n;

  const displayCount =
    mode === 'walk' ? walkCountBigInt.toString() : String(enumeration.totalCount);

  const activePath =
    selectedPathIndex !== null ? enumeration.paths[selectedPathIndex] ?? null : null;

  const isCircuit = startId !== '' && startId === endId && length > 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <div className="brand-eyebrow">Matematika Diskrit &middot; Graf II</div>
          <h1 className="brand-title">Kalkulator Banyaknya Jalur Antar Simpul</h1>
        </div>

        <div className="topbar-controls">
          <div className="preset-group">
            <label htmlFor="preset-select" className="preset-label">
              Contoh
            </label>
            <select
              id="preset-select"
              className="select-input"
              value={presetId}
              onChange={(e) => loadPreset(e.target.value)}
            >
              {presetId === 'custom' && (
                <option value="custom">{customNote?.source ?? 'Soal Custom'}</option>
              )}
              {GRAPH_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn btn-active"
            onClick={() => setIsCustomOpen(true)}
          >
            <Plus size={14} />
            Input Soal
          </button>
          <button
            type="button"
            className="btn"
            onClick={handleReset}
            title="Kembalikan contoh ke posisi awal"
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </header>

      <main className="workbench">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <GraphCanvas
            vertices={vertices}
            edges={edges}
            directed={directed}
            tool={tool}
            onToolChange={setTool}
            onDirectedChange={(val) => {
              setDirected(val);
              setSelectedPathIndex(null);
            }}
            onMoveVertex={handleMoveVertex}
            onAddVertex={handleAddVertex}
            onAddEdge={handleAddEdge}
            onDeleteVertex={handleDeleteVertex}
            onDeleteEdge={handleDeleteEdge}
            startId={startId}
            endId={endId}
            activePath={activePath}
            componentCount={componentCount}
          />

          {(customNote || currentPreset) && (
            <div className="panel preset-note" style={{ borderTop: '1px solid var(--border)' }}>
              <strong>{customNote ? customNote.source : currentPreset?.source}.</strong>{' '}
              {customNote ? customNote.description : currentPreset?.description}
            </div>
          )}
        </div>

        <div className="right-col">
          {/* Query Panel */}
          <section className="panel query-card" aria-label="Parameter perhitungan jalur">
            <div className="query-grid">
              <div className="field">
                <label htmlFor="start-vertex" className="field-label">
                  Simpul Asal
                </label>
                <select
                  id="start-vertex"
                  className="select-input"
                  value={startId}
                  onChange={(e) => {
                    setStartId(e.target.value);
                    setSelectedPathIndex(null);
                  }}
                >
                  {vertices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="end-vertex" className="field-label">
                  Simpul Tujuan
                </label>
                <select
                  id="end-vertex"
                  className="select-input"
                  value={endId}
                  onChange={(e) => {
                    setEndId(e.target.value);
                    setSelectedPathIndex(null);
                  }}
                >
                  {vertices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field field-length">
                <span className="field-label">Panjang (r)</span>
                <div className="number-stepper">
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={length <= 1}
                    onClick={() => {
                      setLength((prev) => Math.max(1, prev - 1));
                      setSelectedPathIndex(null);
                    }}
                    aria-label="Kurangi panjang jalur"
                  >
                    −
                  </button>
                  <span className="stepper-val">{length}</span>
                  <button
                    type="button"
                    className="stepper-btn"
                    disabled={length >= 10}
                    onClick={() => {
                      setLength((prev) => Math.min(10, prev + 1));
                      setSelectedPathIndex(null);
                    }}
                    aria-label="Tambah panjang jalur"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="mode-row" role="radiogroup" aria-label="Definisi jalur">
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'walk'}
                className={`mode-btn ${mode === 'walk' ? 'active' : ''}`}
                onClick={() => {
                  setMode('walk');
                  setSelectedPathIndex(null);
                }}
              >
                <span className="mode-title">Walk / Path (A&#x02B3;)</span>
                <span className="mode-sub">Matdisk · bebas ulang</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={mode === 'trail'}
                className={`mode-btn ${mode === 'trail' ? 'active' : ''}`}
                onClick={() => {
                  setMode('trail');
                  setSelectedPathIndex(null);
                }}
              >
                <span className="mode-title">Simple Path (Trail)</span>
                <span className="mode-sub">Tanpa sisi berulang</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={mode === 'simple'}
                className={`mode-btn ${mode === 'simple' ? 'active' : ''}`}
                onClick={() => {
                  setMode('simple');
                  setSelectedPathIndex(null);
                }}
              >
                <span className="mode-title">Path (Struktur Data)</span>
                <span className="mode-sub">Tanpa simpul berulang</span>
              </button>
            </div>

            <div className="result-band">
              <div className="result-count-wrap">
                <span className="result-number">{displayCount}</span>
                <span className="result-unit">
                  {isCircuit ? 'sirkuit' : 'jalur'}
                </span>
              </div>
              <div className="result-formula">
                {mode === 'walk' ? (
                  <>
                    (A<sup>{length}</sup>)<sub>{startLabel},{endLabel}</sub> = {displayCount}
                  </>
                ) : (
                  <>
                    {startLabel} → {endLabel}, r = {length}
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Analysis Panel */}
          <section className="panel" aria-label="Rincian perhitungan">
            <div className="tabs-bar" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'matrix'}
                className={`tab-btn ${activeTab === 'matrix' ? 'active' : ''}`}
                onClick={() => setActiveTab('matrix')}
              >
                Matriks A<sup>r</sup>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'paths'}
                className={`tab-btn ${activeTab === 'paths' ? 'active' : ''}`}
                onClick={() => setActiveTab('paths')}
              >
                Daftar Jalur ({enumeration.totalCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'repr'}
                className={`tab-btn ${activeTab === 'repr' ? 'active' : ''}`}
                onClick={() => setActiveTab('repr')}
              >
                Representasi &amp; Derajat
              </button>
            </div>

            <div className="tab-body">
              {activeTab === 'matrix' && (
                <MatrixViewer
                  vertices={vertices}
                  powers={matrixPowers}
                  targetLength={length}
                  startIdx={startIdx}
                  endIdx={endIdx}
                  directed={directed}
                  onApplyMatrix={handleApplyMatrix}
                />
              )}

              {activeTab === 'paths' && (
                <PathList
                  result={enumeration}
                  mode={mode}
                  length={length}
                  startLabel={startLabel}
                  endLabel={endLabel}
                  selectedPathIndex={selectedPathIndex}
                  onSelectPath={setSelectedPathIndex}
                  activePath={activePath}
                />
              )}

              {activeTab === 'repr' && (
                <RepresentationsPanel
                  vertices={vertices}
                  edges={edges}
                  directed={directed}
                />
              )}
            </div>
          </section>
        </div>
      </main>

      <footer className="app-footer">
        <span>
          Metode matriks ketetanggaan <strong>(A&#x02B3;)ᵢⱼ</strong> berdasarkan materi Graf I &amp; Graf II.
        </span>
        <span>Matematika Diskrit &middot; Tugas Kelompok</span>
      </footer>

      {isCustomOpen && (
        <CustomGraphModal
          onClose={() => setIsCustomOpen(false)}
          onApply={handleApplyCustomGraph}
        />
      )}
    </div>
  );
}

export default App;
