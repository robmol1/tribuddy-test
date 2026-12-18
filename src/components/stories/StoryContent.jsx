import { safeWebsite } from "../../events"

// Toont de inhoud van een verhaal (TipTap-JSON) zonder HTML in te voegen.
// Alleen bekende onderdelen worden getoond; onbekende onderdelen tonen alleen hun tekst.
// Links alleen als http(s) of mailto, en altijd in een nieuw tabblad zonder doorgifte van de pagina.

function safeHref(href) {
  if (typeof href !== "string") return null
  if (/^mailto:[^\s]+$/i.test(href)) return href
  return safeWebsite(href)
}

function renderText(node, key) {
  let el = node.text ?? ""
  for (const mark of node.marks || []) {
    switch (mark.type) {
      case "bold":
        el = <strong>{el}</strong>
        break
      case "italic":
        el = <em>{el}</em>
        break
      case "underline":
        el = <u>{el}</u>
        break
      case "strike":
        el = <s>{el}</s>
        break
      case "link": {
        const href = safeHref(mark.attrs?.href)
        if (href) el = <a href={href} target="_blank" rel="noopener noreferrer nofollow">{el}</a>
        break
      }
      default:
        break
    }
  }
  return <span key={key}>{el}</span>
}

function renderNodes(nodes) {
  return (nodes || []).map((node, i) => renderNode(node, i))
}

function renderNode(node, key) {
  if (!node || typeof node !== "object") return null
  const children = renderNodes(node.content)
  switch (node.type) {
    case "text":
      return renderText(node, key)
    case "paragraph":
      return <p key={key}>{children}</p>
    case "heading":
      return node.attrs?.level === 3 ? <h3 key={key}>{children}</h3> : <h2 key={key}>{children}</h2>
    case "bulletList":
      return <ul key={key}>{children}</ul>
    case "orderedList": {
      const start = Number.isInteger(node.attrs?.start) ? node.attrs.start : 1
      return <ol key={key} start={start}>{children}</ol>
    }
    case "listItem":
      return <li key={key}>{children}</li>
    case "blockquote":
      return <blockquote key={key}>{children}</blockquote>
    case "horizontalRule":
      return <hr key={key} />
    case "hardBreak":
      return <br key={key} />
    default:
      return children.length > 0 ? <span key={key}>{children}</span> : null
  }
}

export default function StoryContent({ doc, className = "" }) {
  return <div className={`story-content ${className}`}>{renderNodes(doc?.content)}</div>
}
