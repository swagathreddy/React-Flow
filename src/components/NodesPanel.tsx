import { MessageSquare } from 'lucide-react';

export interface NodeType {
  type: string;
  label: string;
  icon: React.ReactNode;
  description?: string;
}

const availableNodes: NodeType[] = [
  {
    type: 'textNode',
    label: 'Message',
    icon: <MessageSquare size={20} />,
    description: 'Send a text message',
  },
];

export default function NodesPanel() {
  const onDragStart = (event: React.DragEvent, nodeType: string) => {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="w-full sm:w-64 bg-white sm:border-l border-gray-200 p-3 sm:p-4">
      <h3 className="text-sm font-semibold text-gray-700 mb-4 hidden sm:block">Nodes Panel</h3>
      <div className="space-y-2">
        {availableNodes.map((node) => (
          <div
            key={node.type}
            draggable
            onDragStart={(e) => onDragStart(e, node.type)}
            className="flex flex-col items-center gap-2 p-4 border-2 border-blue-500 rounded-lg cursor-move hover:bg-blue-50 transition-colors"
          >
            <div className="text-blue-500">{node.icon}</div>
            <span className="text-sm font-medium text-gray-700">{node.label}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
