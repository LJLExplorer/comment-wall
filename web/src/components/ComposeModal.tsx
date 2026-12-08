import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  BoldIcon,
  BulletListIcon,
  CloseIcon,
  ItalicIcon,
  OrderedListIcon,
  SendIcon,
  StrikeIcon,
  UnderlineIcon,
} from './Icons';

interface ComposeModalProps {
  mode: 'create' | 'edit';
  initialHtml?: string;
  onClose: () => void;
  onSubmit: (html: string) => Promise<void>;
}

const TOOLS: Array<{ command: string; label: string; icon: ReactElement }> = [
  { command: 'bold', label: '加粗', icon: <BoldIcon size={17} /> },
  { command: 'italic', label: '斜体', icon: <ItalicIcon size={17} /> },
  { command: 'underline', label: '下划线', icon: <UnderlineIcon size={17} /> },
  { command: 'strikeThrough', label: '删除线', icon: <StrikeIcon size={17} /> },
  { command: 'insertOrderedList', label: '有序列表', icon: <OrderedListIcon size={17} /> },
  { command: 'insertUnorderedList', label: '无序列表', icon: <BulletListIcon size={17} /> },
];

export function ComposeModal({ mode, initialHtml, onClose, onSubmit }: ComposeModalProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (initialHtml) editor.innerHTML = initialHtml;
    editor.focus();
    setText(editor.innerText.trim());
  }, [initialHtml]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        void submit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, text]);

  const runCommand = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    setText(editorRef.current?.innerText.trim() ?? '');
  };

  async function submit() {
    if (submitting) return;
    const editor = editorRef.current;
    if (!editor) return;
    const plain = editor.innerText.trim();
    if (!plain) {
      setError('先写点什么吧');
      editor.focus();
      return;
    }
    if (plain.length > 500) {
      setError('最多 500 字');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(editor.innerHTML);
    } catch (err) {
      setError(err instanceof Error ? err.message : '发表失败，请重试');
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="compose-modal"
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'create' ? '发表新想法' : '编辑想法'}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="compose-modal__head">
          <h2>{mode === 'create' ? '发表新想法' : '编辑想法'}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭">
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="compose-toolbar" role="toolbar" aria-label="格式">
          {TOOLS.map((tool) => (
            <button
              key={tool.command}
              type="button"
              className="compose-toolbar__button"
              title={tool.label}
              aria-label={tool.label}
              onMouseDown={(event) => {
                event.preventDefault();
                runCommand(tool.command);
              }}
            >
              {tool.icon}
            </button>
          ))}
        </div>

        <div
          ref={editorRef}
          className="compose-editor"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="建议内容"
          data-placeholder="现在的会议浓度太高了？把你的真实想法写在这里…"
          onInput={(event) => {
            setText(event.currentTarget.innerText.trim());
            setError(null);
          }}
          onPaste={(event) => {
            event.preventDefault();
            const plain = event.clipboardData.getData('text/plain');
            document.execCommand('insertText', false, plain);
          }}
        />

        <footer className="compose-modal__foot">
          <div className="compose-modal__hint">
            {error ? <span className="compose-modal__error">{error}</span> : <span>支持加粗、列表等简单格式 · ⌘↵ 快速发表</span>}
            <span className={text.length > 500 ? 'is-over' : ''}>{text.length}/500</span>
          </div>
          <button type="button" className="primary-pill" onClick={submit} disabled={submitting || !text}>
            <SendIcon size={16} />
            {submitting ? '发表中…' : mode === 'create' ? '马上发表' : '保存修改'}
          </button>
        </footer>
      </div>
    </div>
  );
}
