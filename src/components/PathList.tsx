import React from 'react';
import type { EnumerationResult, PathMode, PathSequence } from '../types/graph';

interface PathListProps {
  result: EnumerationResult;
  mode: PathMode;
  length: number;
  startLabel: string;
  endLabel: string;
  selectedPathIndex: number | null;
  onSelectPath: (index: number | null) => void;
  activePath: PathSequence | null;
}

const MODE_LABELS: Record<PathMode, string> = {
  walk: 'jalur (walk)',
  trail: 'simple path (trail)',
  simple: 'path tanpa ulang simpul',
};

export const PathList: React.FC<PathListProps> = ({
  result,
  mode,
  length,
  startLabel,
  endLabel,
  selectedPathIndex,
  onSelectPath,
  activePath,
}) => {
  if (result.totalCount === 0) {
    return (
      <div className="empty-state">
        Tidak ditemukan {MODE_LABELS[mode]} dari simpul <strong>{startLabel}</strong> ke{' '}
        <strong>{endLabel}</strong> dengan panjang <strong>{length}</strong>.
      </div>
    );
  }

  return (
    <div>
      <div className="path-toolbar">
        <span>
          Menampilkan {result.paths.length} dari {result.totalCount} {MODE_LABELS[mode]}
        </span>
        {activePath && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onSelectPath(null)}
          >
            Hapus sorotan
          </button>
        )}
      </div>

      <div className="path-list" role="list">
        {result.paths.map((path, index) => {
          const isSelected = selectedPathIndex === index;
          return (
            <button
              key={`${path.vertexIds.join('-')}-${path.edgeIds.join('-')}-${index}`}
              type="button"
              className={`path-item ${isSelected ? 'active' : ''}`}
              onClick={() => onSelectPath(isSelected ? null : index)}
            >
              <span className="path-idx">{index + 1})</span>
              <span className="path-seq">{path.vertexLabels.join(' → ')}</span>
            </button>
          );
        })}
      </div>

      {result.truncated && (
        <div className="notice-bar">
          Daftar rute dibatasi maksimal 150 entri agar browser tetap ringan, tetapi angka total di atas
          tetap akurat.
        </div>
      )}
    </div>
  );
};
