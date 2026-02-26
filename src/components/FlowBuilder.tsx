import { useCallback, useEffect, useRef, useState } from 'react';
import ReactFlow, {
  Node,
  Edge,
  Controls,
  Background,
  BackgroundVariant,
  Connection,
  addEdge,
  useNodesState,
  useEdgesState,
  OnConnect,
  ReactFlowProvider,
  ReactFlowInstance,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Undo2, Redo2 } from 'lucide-react';

import TextNode, { TextNodeData } from './TextNode';
import NodesPanel from './NodesPanel';
import SettingsPanel from './SettingsPanel';
import { supabase } from '../lib/supabase';

interface HistoryState {
  nodes: Node<TextNodeData>[];
  edges: Edge[];
}

const nodeTypes = {
  textNode: TextNode,
};

let nodeId = 0;
const getNodeId = () => `node_${nodeId++}`;

function FlowBuilderContent() {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<TextNodeData>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [reactFlowInstance, setReactFlowInstance] =
    useState<ReactFlowInstance | null>(null);
  const [selectedNode, setSelectedNode] = useState<Node<TextNodeData> | null>(null);
  const [saveError, setSaveError] = useState<string>('');
  const [currentFlowId, setCurrentFlowId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showMobileNodes, setShowMobileNodes] = useState(false);
  
  // Undo/Redo state
  const [undoStack, setUndoStack] = useState<HistoryState[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryState[]>([]);

  // Save a snapshot to undo stack
  const saveSnapshot = useCallback(() => {
    setUndoStack((prev) => [...prev, { nodes, edges }]);
    setRedoStack([]); // Clear redo stack when new action is performed
  }, [nodes, edges]);

  // Undo function
  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;

    const newUndoStack = [...undoStack];
    const previousState = newUndoStack.pop()!;

    setRedoStack((prev) => [...prev, { nodes, edges }]);
    setUndoStack(newUndoStack);
    setNodes(previousState.nodes);
    setEdges(previousState.edges);
  }, [undoStack, nodes, edges, setNodes, setEdges]);

  // Redo function
  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;

    const newRedoStack = [...redoStack];
    const nextState = newRedoStack.pop()!;

    setUndoStack((prev) => [...prev, { nodes, edges }]);
    setRedoStack(newRedoStack);
    setNodes(nextState.nodes);
    setEdges(nextState.edges);
  }, [redoStack, nodes, edges, setNodes, setEdges]);

  const onConnect: OnConnect = useCallback(
    (params: Connection) => {
      if (!params.source || !params.target) return;

      const existingEdgeFromSource = edges.find(
        (edge) => edge.source === params.source && edge.sourceHandle === params.sourceHandle
      );

      if (existingEdgeFromSource) {
        setSaveError('A source handle can only have one outgoing connection!');
        setTimeout(() => setSaveError(''), 3000);
        return;
      }

      saveSnapshot();
      setEdges((eds) => addEdge(params, eds));
      setSaveError('');
    },
    [edges, setEdges, saveSnapshot]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const type = event.dataTransfer.getData('application/reactflow');

      if (typeof type === 'undefined' || !type || !reactFlowInstance) {
        return;
      }

      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNode: Node<TextNodeData> = {
        id: getNodeId(),
        type,
        position,
        data: { text: '' },
      };

      saveSnapshot();
      setNodes((nds) => nds.concat(newNode));
    },
    [reactFlowInstance, setNodes, saveSnapshot]
  );

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node<TextNodeData>) => {
      setSelectedNode(node);
    },
    []
  );

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);

  const onUpdateNode = useCallback(
    (nodeId: string, text: string) => {
      saveSnapshot();
      setNodes((nds) => {
        const updatedNodes = nds.map((node) =>
          node.id === nodeId ? { ...node, data: { ...node.data, text } } : node
        );

        if (selectedNode && selectedNode.id === nodeId) {
          const updatedNode = updatedNodes.find((n) => n.id === nodeId);
          if (updatedNode) {
            setSelectedNode(updatedNode as Node<TextNodeData>);
          }
        }

        return updatedNodes;
      });
    },
    [selectedNode, saveSnapshot, setNodes]
  );

  const onCloseSettings = useCallback(() => {
    setSelectedNode(null);
  }, []);

  // Keyboard shortcuts for undo/redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo]);

  const handleNewFlow = useCallback(() => {
    if (nodes.length > 0) {
      const confirmClear = window.confirm('Start a new flow? This will clear the current canvas.');
      if (!confirmClear) return;
    }
    setNodes([]);
    setEdges([]);
    setSelectedNode(null);
    setCurrentFlowId(null);
    setUndoStack([]);
    setRedoStack([]);
    setSaveError('');
  }, [nodes.length, setNodes, setEdges]);

  useEffect(() => {
    const loadLatestFlow = async () => {
      try {
        const { data, error } = await supabase
          .from('chatbot_flows')
          .select('*')
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) throw error;

        if (data && data.flow_data) {
          const flowData = data.flow_data;
          if (flowData.nodes) {
            const cleanedNodes = flowData.nodes.map((node: Node<TextNodeData>) => {
              // Clean up old default text
              if (node.data.text === 'Text Message' || node.data.text === 'Text Messagef') {
                return { ...node, data: { ...node.data, text: '' } };
              }
              return node;
            });
            setNodes(cleanedNodes);
          }
          if (flowData.edges) setEdges(flowData.edges);
          setCurrentFlowId(data.id);

          const maxId = flowData.nodes.reduce((max: number, node: Node) => {
            const match = node.id.match(/node_(\d+)/);
            if (match) {
              const num = parseInt(match[1]);
              return num > max ? num : max;
            }
            return max;
          }, 0);
          nodeId = maxId + 1;
        }
      } catch (error) {
        console.error('Error loading flow:', error);
      }
    };

    loadLatestFlow();
  }, [setNodes, setEdges]);

  const validateAndSave = useCallback(async () => {
    setSaveError('');

    if (nodes.length === 0) {
      setSaveError('Cannot save an empty flow!');
      return;
    }

    if (nodes.length > 1) {
      const nodesWithoutTarget = nodes.filter((node) => {
        const hasIncomingEdge = edges.some((edge) => edge.target === node.id);
        return !hasIncomingEdge;
      });

      if (nodesWithoutTarget.length > 1) {
        setSaveError('Cannot save flow: More than one node has empty target handles!');
        return;
      }
    }

    setIsSaving(true);

    try {
      const flowData = {
        nodes,
        edges,
      };

      if (currentFlowId) {
        const { error } = await supabase
          .from('chatbot_flows')
          .update({
            flow_data: flowData,
            updated_at: new Date().toISOString(),
          })
          .eq('id', currentFlowId);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('chatbot_flows')
          .insert({
            name: 'Chatbot Flow',
            flow_data: flowData,
          })
          .select()
          .single();

        if (error) throw error;
        if (data) setCurrentFlowId(data.id);
      }

      alert('Flow saved successfully!');
    } catch (error) {
      console.error('Error saving flow:', error);
      setSaveError('Failed to save flow. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }, [nodes, edges, currentFlowId]);

  return (
    <div className="h-screen flex flex-col">
      <header className="bg-gray-100 border-b border-gray-300 px-2 sm:px-4 py-2 sm:py-3 flex flex-col sm:flex-row justify-between items-center gap-2 sm:gap-0">
        <div className="flex gap-1 sm:gap-2 items-center w-full sm:w-auto justify-between">
          <div className="flex gap-1 sm:gap-2">
            <button
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title="Undo (Ctrl+Z)"
              className="p-1.5 sm:p-2 bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Undo2 size={16} className="sm:w-[18px] sm:h-[18px] text-gray-600" />
            </button>
            <button
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="Redo (Ctrl+Y)"
              className="p-1.5 sm:p-2 bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Redo2 size={16} className="sm:w-[18px] sm:h-[18px] text-gray-600" />
            </button>
          </div>
          <div className="flex gap-1 sm:gap-2">
            <button
              onClick={handleNewFlow}
              className="hidden sm:block px-3 py-1.5 bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors text-xs font-medium text-gray-700"
              title="Start a new flow"
            >
              New Flow
            </button>
            <button
              onClick={() => setShowMobileNodes(!showMobileNodes)}
              className="sm:hidden px-3 py-1.5 bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors text-xs font-medium text-gray-700"
            >
              {showMobileNodes ? '✕' : '+ Node'}
            </button>
          </div>
        </div>
        <button
          onClick={validateAndSave}
          disabled={isSaving}
          className="w-full sm:w-auto px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-2 border-blue-500 text-blue-600 rounded hover:bg-blue-50 transition-colors font-medium text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
      </header>

      {saveError && (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 px-4 py-3">
          <p className="text-sm">{saveError}</p>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <div ref={reactFlowWrapper} className="flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setReactFlowInstance}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            fitView
          >
            <Controls />
            <Background variant={BackgroundVariant.Dots} gap={12} size={1} />
          </ReactFlow>
        </div>

        {/* Desktop: Right sidebar */}
        <div className="hidden sm:flex sm:w-64 border-l border-gray-200 overflow-y-auto">
          {selectedNode ? (
            <SettingsPanel
              selectedNode={selectedNode}
              onClose={onCloseSettings}
              onUpdateNode={onUpdateNode}
            />
          ) : (
            <NodesPanel />
          )}
        </div>

        {/* Mobile: Bottom sheet for settings (only when node is selected) */}
        {selectedNode && (
          <div className="sm:hidden fixed inset-0 bg-black bg-opacity-50 z-40 pointer-events-none">
            <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-xl max-h-[60vh] overflow-y-auto shadow-2xl pointer-events-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 rounded-t-xl flex justify-between items-center">
                <h3 className="font-medium text-gray-700">Message Settings</h3>
                <button
                  onClick={onCloseSettings}
                  className="text-gray-500 hover:text-gray-700 text-xl"
                >
                  ✕
                </button>
              </div>
              <div className="px-4 py-3">
                <SettingsPanel
                  selectedNode={selectedNode}
                  onClose={onCloseSettings}
                  onUpdateNode={onUpdateNode}
                />
              </div>
            </div>
          </div>
        )}

        {/* Mobile: Nodes menu */}
        {showMobileNodes && (
          <div className="sm:hidden fixed inset-0 bg-black bg-opacity-50 z-40 pointer-events-none">
            <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-xl max-h-[60vh] overflow-y-auto shadow-2xl pointer-events-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 rounded-t-xl flex justify-between items-center">
                <h3 className="font-medium text-gray-700">Menu</h3>
                <button
                  onClick={() => setShowMobileNodes(false)}
                  className="text-gray-500 hover:text-gray-700 text-xl"
                >
                  ✕
                </button>
              </div>
              <div className="px-4 py-4 space-y-3">
                <button
                  onClick={() => {
                    handleNewFlow();
                    setShowMobileNodes(false);
                  }}
                  className="w-full px-3 py-2 bg-red-50 border border-red-300 rounded hover:bg-red-100 transition-colors text-sm font-medium text-red-700"
                >
                  New Flow
                </button>
                <div className="border-t border-gray-200 pt-3">
                  <h4 className="text-xs font-semibold text-gray-600 mb-2">Add Node</h4>
                  <NodesPanel />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FlowBuilder() {
  return (
    <ReactFlowProvider>
      <FlowBuilderContent />
    </ReactFlowProvider>
  );
}
