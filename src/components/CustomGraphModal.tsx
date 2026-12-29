import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { Edge, Vertex } from '../types/graph';
import { edgesFromMatrix } from '../lib/graphMath';

interface CustomGraphModalProps {
  onClose: () => void;
  onApply: (data: {
    name: string;
    description: string;
    directed: boolean;
    vertices: Vertex[];
    edges: Edge[];
    startId: string;
    endId: string;
    length: number;
  }) => void;
}

type InputTab = 'matrix' | 'edges';

function arrangeInCircle(labels: string[]): Vertex[] {
  const n = labels.length;
  const cx = 310;
  const cy = 215;
  const radius = n <= 3 ? 115 : n <= 5 ? 135 : 150;

  return labels.map((label, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, n);
    return {
      id: label,
      label,
      x: Math.round(cx + radius * Math.cos(angle)),
      y: Math.round(cy + radius * Math.sin(angle)),
    };
  });
}

function defaultLabels(n: number): string[] {
  const letters = 'abcdefghijkl';
  return Array.from({ length: n }, (_, i) => letters[i] ?? `v${i + 1}`);
}

function parseEdgeList(text: string): { labels: string[]; pairs: Array<[string, string]> } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const labelSet = new Set<string>();
  const labels: string[] = [];
  const pairs: Array<[string, string]> = [];

  for (const line of lines) {
    // Mendukung format: "a b", "a,b", "a -> b", "a-b", "a→b"
    const normalized = line
      .replace(/->|→|<-|–|-/g, ' ')
      .replace(/[,;{}()]/g, ' ')
      .trim();
    const parts = normalized.split(/\s+/).filter(Boolean);
    if (parts.length < 2) continue;
    const u = parts[0];
    const v = parts[1];
    if (!labelSet.has(u)) {
      labelSet.add(u);
      labels.push(u);
    }
    if (!labelSet.has(v)) {
      labelSet.add(v);
      labels.push(v);
    }
    pairs.push([u, v]);
  }

  return { labels, pairs };
}

export const CustomGraphModal: React.FC<CustomGraphModalProps> = ({
  onClose,
  onApply,
}) => {
  const [inputTab, setInputTab] = useState<InputTab>('matrix');
  const [title, setTitle] = useState<string>('Soal Custom');
  const [directed, setDirected] = useState<boolean>(false);

  // Matrix mode state (disimpan sebagai string agar input bisa dikosongkan saat mengedit)
  const [size, setSize] = useState<number>(4);
  const [labelsRaw, setLabelsRaw] = useState<string>('a, b, c, d');
  const [matrix, setMatrix] = useState<string[][]>([
    ['0', '1', '1', '0'],
    ['1', '0', '0', '1'],
    ['1', '0', '0', '1'],
    ['0', '1', '1', '0'],
  ]);
  const [pasteText, setPasteText] = useState<string>('');
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);

  // Edge list mode state
  const [edgeListText, setEdgeListText] = useState<string>(
    'a b\na c\nb d\nc d'
  );

  // Query target length
  const [targetLength, setTargetLength] = useState<string>('3');
  const [error, setError] = useState<string>('');

  const parsedLabels = useMemo(() => {
    const parts = labelsRaw
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const fallback = defaultLabels(size);
    return Array.from({ length: size }, (_, i) => parts[i] || fallback[i]);
  }, [labelsRaw, size]);

  const handleSizeChange = (nextSize: number) => {
    const clamped = Math.max(2, Math.min(8, nextSize));
    setSize(clamped);
    setLabelsRaw(defaultLabels(clamped).join(', '));
    setMatrix((prev) =>
      Array.from({ length: clamped }, (_, i) =>
        Array.from({ length: clamped }, (_, j) => prev[i]?.[j] ?? '0')
      )
    );
    setError('');
  };

  const handleCellChange = (i: number, j: number, raw: string) => {
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const normalized =
      digits === '' ? '' : String(Math.min(6, Number.parseInt(digits, 10)));
    setMatrix((prev) => {
      const next = prev.map((row) => [...row]);
      next[i][j] = normalized;
      if (!directed && i !== j) {
        next[j][i] = normalized;
      }
      return next;
    });
  };

  const handleCellBlur = (i: number, j: number) => {
    setMatrix((prev) => {
      if (prev[i]?.[j] !== '') return prev;
      const next = prev.map((row) => [...row]);
      next[i][j] = '0';
      if (!directed && i !== j) {
        next[j][i] = '0';
      }
      return next;
    });
  };

  const handleLengthChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (digits === '') {
      setTargetLength('');
      return;
    }
    const clamped = Math.min(10, Number.parseInt(digits, 10));
    setTargetLength(String(clamped));
  };

  const handleLengthBlur = () => {
    const parsed = Number.parseInt(targetLength || '1', 10);
    setTargetLength(String(Math.max(1, Math.min(10, Number.isNaN(parsed) ? 1 : parsed))));
  };

  const handleParsePaste = () => {
    const rows = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) =>
        l
          .replace(/[[\],;]/g, ' ')
          .trim()
          .split(/\s+/)
          .map((tok) => String(Math.max(0, Math.min(6, Number.parseInt(tok, 10) || 0))))
      );

    if (rows.length < 2 || rows.length > 8) {
      setError('Masukkan matriks persegi berukuran 2×2 sampai 8×8.');
      return;
    }

    const n = rows.length;
    if (rows.some((r) => r.length !== n)) {
      setError(`Setiap baris harus memiliki tepat ${n} angka.`);
      return;
    }

    setSize(n);
    setLabelsRaw(defaultLabels(n).join(', '));
    setMatrix(rows);
    setShowPasteBox(false);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = title.trim() || 'Soal Custom';

    if (inputTab === 'matrix') {
      const uniqueLabels = new Set(parsedLabels);
      if (uniqueLabels.size !== parsedLabels.length) {
        setError('Label simpul tidak boleh ada yang sama.');
        return;
      }

      const numericMatrix = matrix.map((row) =>
        row.map((cell) => Math.max(0, Math.min(6, Number.parseInt(cell || '0', 10) || 0)))
      );
      const safeLength = Math.max(1, Math.min(10, Number.parseInt(targetLength || '1', 10) || 1));
      const vertices = arrangeInCircle(parsedLabels);
      const edges = edgesFromMatrix(vertices, numericMatrix, directed);

      onApply({
        name: cleanName,
        description: `Graf custom dari input matriks ketetanggaan (${size}×${size}, ${
          directed ? 'berarah' : 'tak berarah'
        }).`,
        directed,
        vertices,
        edges,
        startId: vertices[0]?.id ?? '',
        endId: vertices[vertices.length - 1]?.id ?? '',
        length: safeLength,
      });
      return;
    }

    // Edge list mode
    const parsed = parseEdgeList(edgeListText);
    if (parsed.labels.length === 0 || parsed.pairs.length === 0) {
      setError('Masukkan minimal 1 sisi (contoh: a b atau a -> b).');
      return;
    }
    if (parsed.labels.length > 10) {
      setError('Maksimal 10 simpul agar tampilan graf tetap rapi.');
      return;
    }

    const vertices = arrangeInCircle(parsed.labels);
    const edges: Edge[] = parsed.pairs.map(([from, to], idx) => ({
      id: `e_custom_${idx + 1}`,
      from,
      to,
    }));

    const safeLength = Math.max(1, Math.min(10, Number.parseInt(targetLength || '1', 10) || 1));
    onApply({
      name: cleanName,
      description: `Graf custom dari daftar sisi (${vertices.length} simpul, ${edges.length} sisi, ${
        directed ? 'berarah' : 'tak berarah'
      }).`,
      directed,
      vertices,
      edges,
      startId: vertices[0]?.id ?? '',
      endId: vertices[vertices.length - 1]?.id ?? '',
      length: safeLength,
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-head">
          <div>
            <div className="brand-eyebrow" style={{ marginBottom: 2 }}>
              Input Manual
            </div>
            <h2 id="custom-modal-title" className="modal-title">
              Masukkan Soal / Graf Sendiri
            </h2>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Tutup dialog"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="modal-top-fields">
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="custom-title" className="field-label">
                  Nama Soal / Latihan
                </label>
                <input
                  id="custom-title"
                  type="text"
                  className="text-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Misal: Tugas No. 2"
                />
              </div>

              <div className="field">
                <span className="field-label">Jenis Graf</span>
                <div className="segmented" role="group" aria-label="Arah graf custom">
                  <button
                    type="button"
                    className={`seg-btn ${!directed ? 'active' : ''}`}
                    onClick={() => setDirected(false)}
                  >
                    Tak Berarah
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${directed ? 'active' : ''}`}
                    onClick={() => setDirected(true)}
                  >
                    Berarah
                  </button>
                </div>
              </div>

              <div className="field" style={{ width: 92 }}>
                <label htmlFor="custom-r" className="field-label">
                  Panjang (r)
                </label>
                <input
                  id="custom-r"
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  className="text-input mono-input"
                  value={targetLength}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => handleLengthChange(e.target.value)}
                  onBlur={handleLengthBlur}
                />
              </div>
            </div>

            <div className="modal-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={inputTab === 'matrix'}
                className={`tab-btn ${inputTab === 'matrix' ? 'active' : ''}`}
                onClick={() => {
                  setInputTab('matrix');
                  setError('');
                }}
              >
                Input Matriks A
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={inputTab === 'edges'}
                className={`tab-btn ${inputTab === 'edges' ? 'active' : ''}`}
                onClick={() => {
                  setInputTab('edges');
                  setError('');
                }}
              >
                Input Daftar Sisi (Edge List)
              </button>
            </div>

            {inputTab === 'matrix' ? (
              <div className="modal-section">
                <div className="modal-matrix-controls">
                  <div className="field" style={{ width: 120 }}>
                    <span className="field-label">Jumlah Simpul</span>
                    <div className="number-stepper">
                      <button
                        type="button"
                        className="stepper-btn"
                        disabled={size <= 2}
                        onClick={() => handleSizeChange(size - 1)}
                      >
                        −
                      </button>
                      <span className="stepper-val">{size}</span>
                      <button
                        type="button"
                        className="stepper-btn"
                        disabled={size >= 8}
                        onClick={() => handleSizeChange(size + 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="field" style={{ flex: 1 }}>
                    <label htmlFor="custom-labels" className="field-label">
                      Label Simpul (pisahkan koma)
                    </label>
                    <input
                      id="custom-labels"
                      type="text"
                      className="text-input mono-input"
                      value={labelsRaw}
                      onChange={(e) => setLabelsRaw(e.target.value)}
                      placeholder="a, b, c, d"
                    />
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ alignSelf: 'flex-end', marginBottom: 3 }}
                    onClick={() => setShowPasteBox((v) => !v)}
                  >
                    {showPasteBox ? 'Tutup Paste' : 'Paste Teks'}
                  </button>
                </div>

                {showPasteBox && (
                  <div className="paste-box">
                    <textarea
                      className="textarea-input"
                      rows={4}
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                      placeholder={'Contoh:\n0 1 1 0\n1 0 0 1\n1 0 0 1\n0 1 1 0'}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-active"
                      style={{ marginTop: 8 }}
                      onClick={handleParsePaste}
                    >
                      Baca Matriks dari Teks
                    </button>
                  </div>
                )}

                <div className="matrix-scroll">
                  <div
                    className="matrix-frame"
                    style={{
                      gridTemplateColumns: `auto repeat(${size}, minmax(44px, auto))`,
                    }}
                  >
                    <div className="matrix-corner" />
                    {parsedLabels.map((lbl, j) => (
                      <div key={`mh-c-${j}`} className="matrix-col-head">
                        {lbl}
                      </div>
                    ))}
                    {parsedLabels.map((rowLbl, i) => (
                      <React.Fragment key={`mh-r-${i}`}>
                        <div className="matrix-row-head">{rowLbl}</div>
                        {parsedLabels.map((colLbl, j) => (
                          <input
                            key={`mc-${i}-${j}`}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            className="matrix-edit-input"
                            value={matrix[i]?.[j] ?? ''}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => handleCellChange(i, j, e.target.value)}
                            onBlur={() => handleCellBlur(i, j)}
                            aria-label={`Entri ${rowLbl} ke ${colLbl}`}
                          />
                        ))}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <p className="matrix-caption" style={{ marginTop: 6 }}>
                  {directed
                    ? 'Graf berarah: isi (i, j) sesuai jumlah busur dari i ke j.'
                    : 'Graf tak berarah: matriks otomatis simetris. Nilai diagonal = jumlah loop.'}
                </p>
              </div>
            ) : (
              <div className="modal-section">
                <label htmlFor="custom-edgelist" className="field-label" style={{ display: 'block', marginBottom: 6 }}>
                  Daftar Sisi (1 sisi per baris)
                </label>
                <textarea
                  id="custom-edgelist"
                  className="textarea-input"
                  rows={7}
                  value={edgeListText}
                  onChange={(e) => setEdgeListText(e.target.value)}
                  placeholder={'a b\na -> c\nb d\nc c'}
                />
                <p className="matrix-caption" style={{ marginTop: 8 }}>
                  Format bebas: <code>a b</code>, <code>a, b</code>, atau <code>a -&gt; b</code>.
                  Tulis baris yang sama berulang untuk sisi ganda, dan <code>c c</code> untuk{' '}
                  <em>loop</em>.
                </p>
              </div>
            )}

            {error && <div className="error-bar">{error}</div>}
          </div>

          <div className="modal-foot">
            <button type="button" className="btn" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn btn-active">
              Terapkan ke Kalkulator
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
