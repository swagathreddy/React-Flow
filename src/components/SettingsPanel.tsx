import { ArrowLeft } from 'lucide-react';
import { Node } from 'reactflow';
import { TextNodeData } from './TextNode';

interface SettingsPanelProps {
  selectedNode: Node<TextNodeData> | null;
  onClose: () => void;
  onUpdateNode: (nodeId: string, text: string) => void;
}

export default function SettingsPanel({
  selectedNode,
  onClose,
  onUpdateNode,
}: SettingsPanelProps) {
  if (!selectedNode) return null;

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onUpdateNode(selectedNode.id, e.target.value);
  };

  const currentText = selectedNode.data.text || '';

  return (
    <aside className="w-full sm:w-64 bg-white sm:border-l border-gray-200 p-3 sm:p-4">
      <div className="mb-4 hidden sm:block">
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-4"
        >
          <ArrowLeft size={16} />
          <span className="text-sm">Back</span>
        </button>
        <h3 className="text-sm font-semibold text-gray-700">Message Settings</h3>
      </div>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="node-text"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Text
          </label>
          <textarea
            id="node-text"
            key={selectedNode.id}
            value={currentText}
            onChange={handleTextChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            rows={4}
            placeholder="Enter message text..."
          />
        </div>
      </div>
    </aside>
  );
}
