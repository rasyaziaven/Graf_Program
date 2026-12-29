import React, { useEffect, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import type { Vertex } from '../types/graph';

interface MatrixViewerProps {
  vertices: Vertex[];
  powers: bigint[][][];
  targetLength: number;
  startIdx: number;
  endIdx: number;
  directed: boolean;
  onApplyMatrix: (matrix: number[][]) => void;
}

export const MatrixViewer: React.FC<MatrixViewerProps> = ({
  vertices,
  powers,
  targetLength,
  startIdx,
  endIdx,
  directed,
  onApplyMatrix,
}) => {
  const [selectedPower, setSelectedPower] = useState<number>(targetLength);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<string[][]>([]);

  useEffect(() => {
    setSelectedPower(targetLength);
  }, [targetLength]);

  const safePower = Math.min(selectedPower, powers.length - 1);
  const currentMatrix = powers[safePower] ?? [];

  const startEditing = () => {
    const base = powers[1] ?? [];
    setDraft(base.map((row) => row.map((v) => v.toString())));
    setIsEditing(true);
  };

  const handleDraftChange = (i: number, j: number, raw: string) => {
    // Izinkan kosong saat mengetik/hapus, buang karakter non-angka dan nol di depan
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const normalized =
      digits === '' ? '' : String(Math.min(6, Number.parseInt(digits, 10)));
    setDraft((prev) => {
      const copy = prev.map((row) => [...row]);
      copy[i][j] = normalized;
      if (!directed && i !== j) {
        copy[j][i] = normalized;
      }
      return copy;
    });
  };

  const handleDraftBlur = (i: number, j: number) => {
    setDraft((prev) => {
      if (prev[i]?.[j] !== '') return prev;
      const copy = prev.map((row) => [...row]);
      copy[i][j] = '0';
      if (!directed && i !== j) {
        copy[j][i] = '0';
      }
      return copy;
    });
  };

  const applyDraft = () => {
    const numeric = draft.map((row) =>
      row.map((cell) => Math.max(0, Math.min(6, Number.parseInt(cell || '0', 10) || 0)))
    );
    onApplyMatrix(numeric);
    setIsEditing(false);
  };

  const startLabel = vertices[startIdx]?.label ?? '-';
  const endLabel = vertices[endIdx]?.label ?? '-';
  const cellValue =
    currentMatrix[startIdx]?.[endIdx] !== undefined
      ? currentMatrix[startIdx][endIdx].toString()
      : '0';

  if (vertices.length === 0) {
    return (
      <div className="empty-state">
        Belum ada simpul pada graf. Tambahkan simpul di kanvas untuk melihat matriks ketetanggaan.
      </div>
    );
  }

  return (
    <div>
      <div className="matrix-header-row">
        {!isEditing ? (
          <div className="power-pills" role="group" aria-label="Pilih pangkat matriks">
            {powers.map((_, r) => {
              if (r === 0) return null;
              return (
                <button
                  key={r}
                  type="button"
                  className={`power-pill ${safePower === r ? 'active' : ''}`}
                  onClick={() => setSelectedPower(r)}
                >
                  A{r === 1 ? '' : <sup>{r}</sup>}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="field-label">Edit Matriks Ketetanggaan A</span>
        )}

        {!isEditing ? (
          <button type="button" className="btn btn-sm" onClick={startEditing}>
            <Pencil size={13} />
            Edit A
          </button>
        ) : (
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => setIsEditing(false)}>
              <X size={13} />
              Batal
            </button>
            <button type="button" className="btn btn-sm btn-active" onClick={applyDraft}>
              <Check size={13} />
              Terapkan
            </button>
          </div>
        )}
      </div>

      <div className="matrix-scroll">
        <div
          className="matrix-frame"
          style={{
            gridTemplateColumns: `auto repeat(${vertices.length}, minmax(40px, auto))`,
          }}
        >
          <div className="matrix-corner" />
          {vertices.map((v, j) => (
            <div
              key={`col-${v.id}`}
              className={`matrix-col-head ${!isEditing && j === endIdx ? 'is-target' : ''}`}
            >
              {v.label}
            </div>
          ))}

          {vertices.map((rowV, i) => (
            <React.Fragment key={`row-${rowV.id}`}>
              <div
                className={`matrix-row-head ${!isEditing && i === startIdx ? 'is-source' : ''}`}
              >
                {rowV.label}
              </div>
              {vertices.map((colV, j) => {
                if (isEditing) {
                  return (
                    <input
                      key={`edit-${i}-${j}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      className="matrix-edit-input"
                      value={draft[i]?.[j] ?? ''}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleDraftChange(i, j, e.target.value)}
                      onBlur={() => handleDraftBlur(i, j)}
                      aria-label={`Entri baris ${rowV.label} kolom ${colV.label}`}
                    />
                  );
                }

                const isTarget = i === startIdx && j === endIdx;
                const isRowOrCol = i === startIdx || j === endIdx;
                const isDiag = i === j;
                const val = currentMatrix[i]?.[j] ?? 0n;

                return (
                  <div
                    key={`cell-${i}-${j}`}
                    className={[
                      'matrix-cell',
                      isRowOrCol ? 'is-row-col' : '',
                      isTarget ? 'is-highlight' : '',
                      isDiag ? 'is-diagonal' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {val.toString()}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {!isEditing ? (
        <p className="matrix-caption">
          Pada <strong>A{safePower === 1 ? '' : <sup>{safePower}</sup>}</strong>, entri baris{' '}
          <strong>{startLabel}</strong> kolom <strong>{endLabel}</strong> bernilai{' '}
          <strong>{cellValue}</strong> — artinya terdapat{' '}
          <strong>
            {cellValue} {startIdx === endIdx ? 'sirkuit' : 'jalur'}
          </strong>{' '}
          dengan panjang <strong>{safePower}</strong>.
        </p>
      ) : (
        <p className="matrix-caption">
          {directed
            ? 'Mode berarah: setiap sel (i, j) menyatakan jumlah busur dari simpul i ke simpul j.'
            : 'Mode tak berarah: matriks otomatis dijaga simetris. Nilai diagonal = jumlah loop.'}
        </p>
      )}
    </div>
  );
};
