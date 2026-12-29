import type {
  DegreeRow,
  Edge,
  EnumerationResult,
  HandshakingSummary,
  PathMode,
  PathSequence,
  Vertex,
} from '../types/graph';

/**
 * Membangun matriks ketetanggaan A berukuran n x n.
 * - Graf tak berarah: simetris, sisi ganda dihitung sesuai multiplisitas, loop = 1 pada (i, i)
 *   (sesuai konvensi Graf I hal. 35-36).
 * - Graf berarah: A[i][j] = jumlah busur dari v_i ke v_j.
 */
export function buildAdjacencyMatrix(
  vertices: Vertex[],
  edges: Edge[],
  directed: boolean
): bigint[][] {
  const n = vertices.length;
  const indexMap = new Map<string, number>();
  vertices.forEach((v, idx) => indexMap.set(v.id, idx));

  const matrix: bigint[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => 0n)
  );

  for (const edge of edges) {
    const u = indexMap.get(edge.from);
    const v = indexMap.get(edge.to);
    if (u === undefined || v === undefined) continue;

    matrix[u][v] += 1n;
    if (!directed && u !== v) {
      matrix[v][u] += 1n;
    }
  }

  return matrix;
}

export function identityMatrix(n: number): bigint[][] {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1n : 0n))
  );
}

export function multiplyMatrices(a: bigint[][], b: bigint[][]): bigint[][] {
  const n = a.length;
  const result: bigint[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => 0n)
  );

  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      const aik = a[i][k];
      if (aik === 0n) continue;
      for (let j = 0; j < n; j++) {
        result[i][j] += aik * b[k][j];
      }
    }
  }

  return result;
}

/**
 * Mengembalikan array pangkat matriks [A^0, A^1, A^2, ..., A^maxR].
 */
export function computeMatrixPowers(
  matrix: bigint[][],
  maxR: number
): bigint[][][] {
  const n = matrix.length;
  const safeMaxR = Math.max(0, Math.min(maxR, 12));
  const powers: bigint[][][] = [identityMatrix(n)];

  for (let r = 1; r <= safeMaxR; r++) {
    powers.push(multiplyMatrices(powers[r - 1], matrix));
  }

  return powers;
}

/**
 * Mendaftar semua jalur (berbeda berdasarkan urutan simpul & ID sisi) dengan panjang r
 * dari simpul startId ke endId sesuai definisi yang dipilih:
 * - 'walk'   : Matdisk Graf II (sisi & simpul boleh berulang; jumlah selalu sama dengan (A^r)_{ij})
 * - 'trail'  : Matdisk Graf II simple path (tidak ada sisi yang berulang)
 * - 'simple' : Struktur Data path / cycle (tidak ada simpul berulang kecuali simpul akhir == awal)
 */
export function enumeratePaths(
  vertices: Vertex[],
  edges: Edge[],
  directed: boolean,
  startId: string,
  endId: string,
  length: number,
  mode: PathMode,
  displayLimit = 150
): EnumerationResult {
  const labelMap = new Map<string, string>();
  vertices.forEach((v) => labelMap.set(v.id, v.label));

  if (!labelMap.has(startId) || !labelMap.has(endId) || length < 0) {
    return { paths: [], totalCount: 0, truncated: false };
  }

  if (length === 0) {
    if (startId === endId) {
      return {
        paths: [
          {
            vertexIds: [startId],
            vertexLabels: [labelMap.get(startId) ?? startId],
            edgeIds: [],
          },
        ],
        totalCount: 1,
        truncated: false,
      };
    }
    return { paths: [], totalCount: 0, truncated: false };
  }

  // Untuk 'walk', jumlah eksak selalu bisa diambil dari A^r
  const adjMatrix = buildAdjacencyMatrix(vertices, edges, directed);
  const startIdx = vertices.findIndex((v) => v.id === startId);
  const endIdx = vertices.findIndex((v) => v.id === endId);
  let exactWalkTotal: number | null = null;
  if (mode === 'walk' && startIdx !== -1 && endIdx !== -1) {
    const powers = computeMatrixPowers(adjMatrix, length);
    const val = powers[length][startIdx][endIdx];
    exactWalkTotal = val <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(val) : -1;
  }

  // Bangun adjacency list berbasis edge objek
  const adj = new Map<string, Array<{ to: string; edgeId: string }>>();
  vertices.forEach((v) => adj.set(v.id, []));

  for (const edge of edges) {
    const fromList = adj.get(edge.from);
    if (!fromList) continue;
    fromList.push({ to: edge.to, edgeId: edge.id });
    if (!directed && edge.from !== edge.to) {
      adj.get(edge.to)?.push({ to: edge.from, edgeId: edge.id });
    }
  }

  const paths: PathSequence[] = [];
  const usedEdges = new Set<string>();
  const visitedVertices = new Set<string>([startId]);
  const currentVertices: string[] = [startId];
  const currentEdges: string[] = [];

  const HARD_ENUM_LIMIT = mode === 'walk' ? displayLimit : 2000;
  let totalCount = 0;
  let truncated = false;

  const dfs = (current: string, step: number): void => {
    if (truncated && mode === 'walk') return;
    if (totalCount >= HARD_ENUM_LIMIT && mode !== 'walk') {
      truncated = true;
      return;
    }

    if (step === length) {
      if (current === endId) {
        totalCount += 1;
        if (paths.length < displayLimit) {
          paths.push({
            vertexIds: [...currentVertices],
            vertexLabels: currentVertices.map((id) => labelMap.get(id) ?? id),
            edgeIds: [...currentEdges],
          });
        } else {
          truncated = true;
        }
      }
      return;
    }

    const neighbors = adj.get(current) ?? [];
    for (const next of neighbors) {
      if (mode === 'trail' && usedEdges.has(next.edgeId)) {
        continue;
      }

      if (mode === 'simple') {
        if (usedEdges.has(next.edgeId)) continue;
        const isClosingStep = step + 1 === length && next.to === startId && endId === startId;
        if (!isClosingStep && visitedVertices.has(next.to)) {
          continue;
        }
      }

      currentVertices.push(next.to);
      currentEdges.push(next.edgeId);
      const addedEdge = mode !== 'walk';
      const addedVertex = mode === 'simple' && !visitedVertices.has(next.to);
      if (addedEdge) usedEdges.add(next.edgeId);
      if (addedVertex) visitedVertices.add(next.to);

      dfs(next.to, step + 1);

      currentVertices.pop();
      currentEdges.pop();
      if (addedEdge) usedEdges.delete(next.edgeId);
      if (addedVertex) visitedVertices.delete(next.to);

      if (truncated && mode === 'walk') return;
      if (truncated && mode !== 'walk') return;
    }
  };

  dfs(startId, 0);

  if (mode === 'walk' && exactWalkTotal !== null) {
    if (exactWalkTotal === -1 || exactWalkTotal > displayLimit) {
      truncated = true;
    }
    return {
      paths,
      totalCount: exactWalkTotal === -1 ? paths.length : exactWalkTotal,
      truncated,
    };
  }

  return { paths, totalCount, truncated };
}

/**
 * Menghitung daftar ketetanggaan (adjacency list).
 */
export function getAdjacencyList(
  vertices: Vertex[],
  edges: Edge[],
  directed: boolean
): Array<{ vertex: Vertex; neighbors: string[] }> {
  const labelMap = new Map<string, string>();
  vertices.forEach((v) => labelMap.set(v.id, v.label));

  const listMap = new Map<string, string[]>();
  vertices.forEach((v) => listMap.set(v.id, []));

  for (const edge of edges) {
    const toLabel = labelMap.get(edge.to);
    const fromLabel = labelMap.get(edge.from);
    if (!toLabel || !fromLabel) continue;

    listMap.get(edge.from)?.push(toLabel);
    if (!directed && edge.from !== edge.to) {
      listMap.get(edge.to)?.push(fromLabel);
    }
  }

  return vertices.map((vertex) => ({
    vertex,
    neighbors: listMap.get(vertex.id) ?? [],
  }));
}

/**
 * Menghitung derajat setiap simpul (loop = +2 untuk tak berarah, +1 in & +1 out untuk berarah).
 */
export function getDegrees(
  vertices: Vertex[],
  edges: Edge[],
  directed: boolean
): DegreeRow[] {
  const labelMap = new Map<string, string>();
  vertices.forEach((v) => labelMap.set(v.id, v.label));

  const rows = new Map<string, DegreeRow>();
  vertices.forEach((v) =>
    rows.set(v.id, {
      vertexId: v.id,
      label: v.label,
      degree: 0,
      inDegree: 0,
      outDegree: 0,
      neighbors: [],
    })
  );

  for (const edge of edges) {
    const fromRow = rows.get(edge.from);
    const toRow = rows.get(edge.to);
    if (!fromRow || !toRow) continue;

    if (directed) {
      fromRow.outDegree += 1;
      toRow.inDegree += 1;
      fromRow.degree = fromRow.inDegree + fromRow.outDegree;
      toRow.degree = toRow.inDegree + toRow.outDegree;
      fromRow.neighbors.push(toRow.label);
    } else if (edge.from === edge.to) {
      fromRow.degree += 2;
      if (!fromRow.neighbors.includes(fromRow.label)) {
        fromRow.neighbors.push(fromRow.label);
      }
    } else {
      fromRow.degree += 1;
      toRow.degree += 1;
      fromRow.neighbors.push(toRow.label);
      toRow.neighbors.push(fromRow.label);
    }
  }

  return vertices.map((v) => rows.get(v.id)!);
}

export function verifyHandshaking(
  vertices: Vertex[],
  edges: Edge[],
  directed: boolean
): HandshakingSummary {
  const degreeRows = getDegrees(vertices, edges, directed);
  const edgeCount = edges.length;

  if (directed) {
    const totalInDegree = degreeRows.reduce((sum, r) => sum + r.inDegree, 0);
    const totalOutDegree = degreeRows.reduce((sum, r) => sum + r.outDegree, 0);
    return {
      totalDegree: totalInDegree + totalOutDegree,
      totalInDegree,
      totalOutDegree,
      edgeCount,
      valid: totalInDegree === edgeCount && totalOutDegree === edgeCount,
    };
  }

  const totalDegree = degreeRows.reduce((sum, r) => sum + r.degree, 0);
  return {
    totalDegree,
    totalInDegree: 0,
    totalOutDegree: 0,
    edgeCount,
    valid: totalDegree === 2 * edgeCount,
  };
}

/**
 * Menghitung banyaknya komponen terhubung (pada graf tak berarah yang mendasari).
 */
export function getComponentCount(vertices: Vertex[], edges: Edge[]): number {
  if (vertices.length === 0) return 0;

  const adj = new Map<string, string[]>();
  vertices.forEach((v) => adj.set(v.id, []));

  for (const e of edges) {
    if (e.from === e.to) continue;
    adj.get(e.from)?.push(e.to);
    adj.get(e.to)?.push(e.from);
  }

  const visited = new Set<string>();
  let components = 0;

  for (const v of vertices) {
    if (visited.has(v.id)) continue;
    components += 1;
    const queue = [v.id];
    visited.add(v.id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of adj.get(curr) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
  }

  return components;
}

/**
 * Membangun ulang daftar sisi dari matriks ketetanggaan yang diedit manual.
 * Posisi simpul yang sudah ada akan dipertahankan.
 */
export function edgesFromMatrix(
  vertices: Vertex[],
  matrix: number[][],
  directed: boolean
): Edge[] {
  const newEdges: Edge[] = [];
  let counter = 1;
  const n = vertices.length;

  for (let i = 0; i < n; i++) {
    const startJ = directed ? 0 : i;
    for (let j = startJ; j < n; j++) {
      const rawCount = matrix[i]?.[j] ?? 0;
      const count = Math.max(0, Math.min(Math.floor(rawCount), 6));
      for (let k = 0; k < count; k++) {
        newEdges.push({
          id: `e_mat_${counter++}`,
          from: vertices[i].id,
          to: vertices[j].id,
        });
      }
    }
  }

  return newEdges;
}
