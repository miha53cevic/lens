import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { cn } from './cn.ts';

// the text's own color, underlined: the accent stays the one color for what's selected
const TEXT_LINK =
  'inline-flex max-w-full min-w-0 cursor-pointer items-center gap-1 text-left align-bottom text-text underline decoration-line-strong underline-offset-2 [transition:text-decoration-color_var(--motion)] not-disabled:hover:decoration-text disabled:cursor-default disabled:opacity-60 [&>svg]:flex-none [&>svg]:text-muted';

interface TextLinkProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** After the text, where it leads: a page in the browser (the default), or another (a folder for a file shown in Finder) */
  icon?: ReactNode;
}

/**
 * A link inside a sentence: a repository's page, release notes, a file to show. A button, not an
 * `<a>`: a page opens nothing itself, the click asks the app or the server, which picks the address.
 * A long name is cut by the place (a `min-w-0` span inside), with the whole in its tooltip.
 */
export function TextLink({ icon = <ExternalLink size={11} />, className, children, ...props }: TextLinkProps) {
  return (
    <button type='button' data-part='text-link' {...props} className={cn(TEXT_LINK, className)}>
      {children}
      {icon}
    </button>
  );
}
