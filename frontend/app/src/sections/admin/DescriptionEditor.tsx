import { useEditor, useEditorState, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { ReactNode } from "react";
import { IconButton, Tooltip } from "@mui/material";
import FormatBoldIcon from "@mui/icons-material/FormatBold";
import FormatItalicIcon from "@mui/icons-material/FormatItalic";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import LinkIcon from "@mui/icons-material/Link";
import LinkOffIcon from "@mui/icons-material/LinkOff";

type Props = {
  value: string;
  onChange: (html: string) => void;
  error?: boolean;
};

function ToolButton({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip title={label}>
      <IconButton
        size="small"
        aria-label={label}
        aria-pressed={active}
        onMouseDown={(e) => e.preventDefault()} // keep the selection in the editor
        onClick={onClick}
        sx={{
          borderRadius: 1.5,
          color: active ? "#2383C5" : "#2E2E2E",
          background: active ? "rgba(35,131,197,0.12)" : "transparent",
        }}
      >
        {children}
      </IconButton>
    </Tooltip>
  );
}

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

// Gmail (<img data-emoji="😊" alt="😊">), Facebook, Messenger and Instagram
// copy emoji as images. The editor has no image node, so those would be
// dropped together with the emoji; put the emoji back as text. Other images
// (real photos) are left alone.
export function emojiImagesToText(html: string): string {
  if (!html.includes("<img")) return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("img").forEach((img) => {
    const emoji = ["data-emoji", "alt", "aria-label"]
      .map((attr) => img.getAttribute(attr) ?? "")
      .find((v) => v.length <= 16 && EMOJI.test(v));
    if (emoji) img.replaceWith(doc.createTextNode(emoji));
  });
  return doc.body.innerHTML;
}

// Only what the backend sanitizer (nh3) lets through: paragraphs, bold,
// italic, underline, lists and https/mailto links.
export default function DescriptionEditor({ value, onChange, error }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        code: false,
        blockquote: false,
        horizontalRule: false,
        strike: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          protocols: ["mailto"],
          // The backend keeps only href anyway.
          HTMLAttributes: { target: null, rel: null, class: null },
        },
      }),
    ],
    content: value,
    editorProps: {
      transformPastedHTML: emojiImagesToText,
      attributes: {
        "aria-label": "Opis",
        style: "min-height: 220px; padding: 12px 14px; outline: none; font-family: Quicksand; line-height: 1.5;",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: !!editor?.isActive("bold"),
      italic: !!editor?.isActive("italic"),
      bulletList: !!editor?.isActive("bulletList"),
      link: !!editor?.isActive("link"),
    }),
  });

  const setLink = () => {
    if (!editor) return;
    const previous = editor.getAttributes("link").href ?? "";
    const input = window.prompt("Adres linku (https://… albo mailto:…)", previous || "https://");
    if (input === null) return;
    const href = input.trim();
    if (!href || href === "https://") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!/^(https:\/\/|mailto:)/i.test(href)) {
      window.alert("Link musi zaczynać się od https:// albo mailto:");
      return;
    }
    if (editor.state.selection.empty && !editor.isActive("link")) {
      editor.chain().focus().insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
  };

  return (
    <div
      style={{
        border: `1px solid ${error ? "#d32f2f" : "rgba(0,0,0,0.23)"}`,
        borderRadius: 12,
        background: "#fff",
        overflow: "hidden",
      }}
    >
      <div
        role="toolbar"
        aria-label="Formatowanie opisu"
        style={{ display: "flex", gap: 4, padding: 6, borderBottom: "1px solid #eee", background: "#fafafa" }}
      >
        <ToolButton label="Pogrubienie" active={!!state?.bold} onClick={() => editor?.chain().focus().toggleBold().run()}>
          <FormatBoldIcon fontSize="small" />
        </ToolButton>
        <ToolButton label="Kursywa" active={!!state?.italic} onClick={() => editor?.chain().focus().toggleItalic().run()}>
          <FormatItalicIcon fontSize="small" />
        </ToolButton>
        <ToolButton label="Lista" active={!!state?.bulletList} onClick={() => editor?.chain().focus().toggleBulletList().run()}>
          <FormatListBulletedIcon fontSize="small" />
        </ToolButton>
        <ToolButton label="Link" active={!!state?.link} onClick={setLink}>
          <LinkIcon fontSize="small" />
        </ToolButton>
        {state?.link && (
          <ToolButton label="Usuń link" active={false} onClick={() => editor?.chain().focus().extendMarkRange("link").unsetLink().run()}>
            <LinkOffIcon fontSize="small" />
          </ToolButton>
        )}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
