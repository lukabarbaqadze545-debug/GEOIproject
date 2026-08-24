/**
 * Rich-text editor built on TipTap.
 *
 * TipTap (ProseMirror) rather than a hand-rolled contentEditable: input
 * handling, undo history, list behaviour, mobile IME and paste sanitisation
 * are exactly the parts that break in a home-made editor.
 *
 * The toolbar is horizontally scrollable on phones rather than wrapped, so the
 * writing area keeps its height when the keyboard is up.
 */
import { useEffect } from 'react';
import { EditorContent, useEditor, type Editor as TiptapEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import CharacterCount from '@tiptap/extension-character-count';
import TextAlign from '@tiptap/extension-text-align';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import clsx from 'clsx';
import { Icon, type IconName } from '@/components/ui/Icon';

export function buildEditorExtensions(placeholder: string) {
  return [
    // StarterKit 3 already bundles bold/italic/underline/strike/code/link and
    // undo-redo, so those are configured here rather than added separately.
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      codeBlock: { HTMLAttributes: { class: 'code-block' } },
      link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer' } },
    }),
    Placeholder.configure({ placeholder }),
    CharacterCount.configure({}),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    TaskList,
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
  ];
}

interface ToolbarButtonProps {
  icon: IconName;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function ToolbarButton({ icon, label, active, disabled, onClick }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the selection: mousedown would blur the editor first.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={clsx(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
        active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-3 hover:text-text',
        disabled && 'pointer-events-none opacity-35',
      )}
    >
      <Icon name={icon} size={16} />
    </button>
  );
}

function Separator() {
  return <div className="mx-0.5 h-5 w-px shrink-0 self-center bg-border" aria-hidden="true" />;
}

function Toolbar({ editor }: { editor: TiptapEditor }) {
  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('ბმულის მისამართი', previous ?? 'https://');
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };

  return (
    <div className="scroll-x no-scrollbar sticky top-0 z-10 flex items-center gap-0.5 border-b border-border bg-bg-elevated/95 px-2 py-1.5 backdrop-blur">
      <ToolbarButton icon="undo" label="დაბრუნება" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} />
      <ToolbarButton icon="redo" label="გამეორება" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} />
      <Separator />

      <button
        type="button"
        title="აბზაცი"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().setParagraph().run()}
        className={clsx(
          'flex h-8 shrink-0 items-center rounded-lg px-2 text-xs font-medium transition-colors',
          editor.isActive('paragraph') ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-3',
        )}
      >
        P
      </button>
      {([1, 2, 3] as const).map((level) => (
        <button
          key={level}
          type="button"
          title={`სათაური ${level}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
          className={clsx(
            'flex h-8 shrink-0 items-center rounded-lg px-2 text-xs font-semibold transition-colors',
            editor.isActive('heading', { level })
              ? 'bg-accent-soft text-accent'
              : 'text-muted hover:bg-surface-3',
          )}
        >
          H{level}
        </button>
      ))}
      <Separator />

      <ToolbarButton icon="bold" label="მსხვილი" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
      <ToolbarButton icon="italic" label="დახრილი" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
      <ToolbarButton icon="underline" label="ხაზგასმული" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} />
      <ToolbarButton icon="strike" label="გადახაზული" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />
      <ToolbarButton icon="code" label="კოდი ტექსტში" active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()} />
      <ToolbarButton icon="link" label="ბმული" active={editor.isActive('link')} onClick={setLink} />
      <Separator />

      <ToolbarButton icon="listBullet" label="ჩამონათვალი" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
      <ToolbarButton icon="listOrdered" label="დანომრილი სია" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
      <ToolbarButton icon="listCheck" label="სია მონიშვნებით" active={editor.isActive('taskList')} onClick={() => editor.chain().focus().toggleTaskList().run()} />
      <Separator />

      <ToolbarButton icon="quote" label="ციტატა" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
      <ToolbarButton icon="grid" label="კოდის ბლოკი" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
      <ToolbarButton icon="minus" label="ჰორიზონტალური ხაზი" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
      <ToolbarButton
        icon="table"
        label="ცხრილის ჩასმა"
        active={editor.isActive('table')}
        onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
      />
      <Separator />

      <ToolbarButton icon="alignLeft" label="მარცხნივ სწორება" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()} />
      <ToolbarButton icon="alignCenter" label="ცენტრში სწორება" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()} />
      <ToolbarButton icon="alignRight" label="მარჯვნივ სწორება" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()} />

      {editor.isActive('table') && (
        <>
          <Separator />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().addRowAfter().run()}
            className="h-8 shrink-0 rounded-lg px-2 text-xs text-muted hover:bg-surface-3"
          >
            +Row
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().addColumnAfter().run()}
            className="h-8 shrink-0 rounded-lg px-2 text-xs text-muted hover:bg-surface-3"
          >
            +Col
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().deleteTable().run()}
            className="h-8 shrink-0 rounded-lg px-2 text-xs text-dim hover:bg-surface-3 hover:text-negative"
          >
            ცხრილის წაშლა
          </button>
        </>
      )}
    </div>
  );
}

export interface RichEditorProps {
  /** Initial HTML. Changing `documentId` reloads content from this prop. */
  html: string;
  documentId: string;
  placeholder?: string;
  onChange: (payload: { html: string; text: string; words: number }) => void;
  className?: string;
}

export function RichEditor({ html, documentId, placeholder = 'დაიწყე წერა…', onChange, className }: RichEditorProps) {
  const editor = useEditor(
    {
      extensions: buildEditorExtensions(placeholder),
      content: html,
      // ProseMirror re-renders through React; this avoids a flush warning.
      immediatelyRender: false,
      editorProps: {
        attributes: {
          class: 'tiptap',
          spellcheck: 'true',
        },
      },
      onUpdate({ editor: instance }) {
        onChange({
          html: instance.getHTML(),
          text: instance.getText(),
          words: instance.storage.characterCount.words(),
        });
      },
    },
    [documentId],
  );

  // Keep the editor in step when a different document is opened.
  useEffect(() => {
    if (!editor) return;
    if (editor.getHTML() !== html) editor.commands.setContent(html, { emitUpdate: false });
    // Only on document switch — not on every keystroke.
  }, [documentId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!editor) {
    return <div className="px-4 py-8 text-sm text-dim">რედაქტორი იტვირთება…</div>;
  }

  return (
    <div className={className}>
      <Toolbar editor={editor} />
      <div
        className="px-4 py-5 sm:px-6"
        onClick={() => editor.chain().focus().run()}
        role="presentation"
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
