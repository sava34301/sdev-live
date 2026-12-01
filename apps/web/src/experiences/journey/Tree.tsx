import type { JNode } from '../../sdev/types';

/** The AST as an outline tree (fits a phone screen). */
export function Tree({ node, visible, active, onTap, compact }: {
  node: JNode;
  visible?: Set<string>;
  active?: Set<string>;
  onTap?: (n: JNode) => void;
  compact?: boolean;
}) {
  const show = !visible || visible.has(node.id);
  return (
    <ul className={`tree ${compact ? 'compact' : ''}`}>
      <TreeItem node={node} visible={visible} active={active} onTap={onTap} show={show} />
    </ul>
  );
}

function TreeItem({ node, visible, active, onTap, show }: { node: JNode; visible?: Set<string>; active?: Set<string>; onTap?: (n: JNode) => void; show: boolean }) {
  return (
    <li className={show ? 'in' : 'out'}>
      <button className={`node k-${node.kind} ${active?.has(node.id) ? 'lit' : ''}`} onClick={() => onTap?.(node)} tabIndex={show ? 0 : -1} aria-hidden={!show}>
        {node.label}
      </button>
      {node.children.length > 0 && (
        <ul>
          {node.children.map((c) => (
            <TreeItem key={c.id} node={c} visible={visible} active={active} onTap={onTap} show={!visible || visible.has(c.id)} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function preorder(n: JNode, out: JNode[] = []): JNode[] {
  out.push(n);
  n.children.forEach((c) => preorder(c, out));
  return out;
}
