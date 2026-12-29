export interface Vertex {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface Edge {
  id: string;
  from: string;
  to: string;
}

export type PathMode = 'walk' | 'trail' | 'simple';

export type EditorTool = 'select' | 'add-vertex' | 'add-edge' | 'delete';

export interface GraphPreset {
  id: string;
  name: string;
  source: string;
  description: string;
  directed: boolean;
  vertices: Vertex[];
  edges: Edge[];
  defaultStart: string;
  defaultEnd: string;
  defaultLength: number;
}

export interface PathSequence {
  vertexIds: string[];
  vertexLabels: string[];
  edgeIds: string[];
}

export interface EnumerationResult {
  paths: PathSequence[];
  totalCount: number;
  truncated: boolean;
}

export interface DegreeRow {
  vertexId: string;
  label: string;
  degree: number;
  inDegree: number;
  outDegree: number;
  neighbors: string[];
}

export interface HandshakingSummary {
  totalDegree: number;
  totalInDegree: number;
  totalOutDegree: number;
  edgeCount: number;
  valid: boolean;
}
