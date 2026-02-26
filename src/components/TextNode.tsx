import { memo } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { MessageSquare } from 'lucide-react';

export interface TextNodeData {
  text: string;
}

function TextNode({ data, selected }: NodeProps<TextNodeData>) {
  return (
    <div
      className={`bg-white rounded-lg shadow-md border-2 transition-all ${
        selected ? 'border-blue-500' : 'border-gray-200'
      }`}
      style={{ minWidth: '200px' }}
    >
      <div className="bg-teal-100 px-3 py-2 rounded-t-lg flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare size={14} className="text-gray-700" />
          <span className="text-xs font-semibold text-gray-700">Send Message</span>
        </div>
      </div>

      <div className="px-3 py-3">
        <p className="text-sm text-gray-700 break-words">
          {data.text || 'Enter your message...'}
        </p>
      </div>

      <Handle
        type="target"
        position={Position.Left}
        className="w-3 h-3 !bg-gray-400 border-2 border-white"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="w-3 h-3 !bg-blue-500 border-2 border-white"
      />
    </div>
  );
}

export default memo(TextNode);
