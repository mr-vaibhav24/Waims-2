import re
from typing import List, Dict, Tuple, Any


class LaTeXFormulaMasker:
    """
    Safely masks LaTeX equations, mathematical notation, code blocks,
    and academic citations with unique placeholders so AI / MT models do not
    mangle mathematical symbols, LaTeX formatting, or citations during translation.
    """

    PLACEHOLDER_PREFIX = "__WAIMS_PROT_"
    PLACEHOLDER_SUFFIX = "__"

    PATTERNS: List[Tuple[str, re.Pattern]] = [
        # Block LaTeX environments: \begin{equation}...\end{equation}, \begin{align}...\end{align}
        (
            "latex_block_env",
            re.compile(
                r"\\begin\{(equation|align|gather|multline|bmatrix|matrix|table)\*?\}[\s\S]*?\\end\{\1\*?\}",
                re.DOTALL
            )
        ),
        # Display math $$ ... $$
        ("latex_display_dollar", re.compile(r"\$\$[\s\S]*?\$\$", re.DOTALL)),
        # Display math \[ ... \]
        ("latex_display_bracket", re.compile(r"\\\[[\s\S]*?\\\]", re.DOTALL)),
        # Inline math \( ... \)
        ("latex_inline_paren", re.compile(r"\\\(.*?\\\)")),
        # Inline math $ ... $ (e.g. $E=mc^2$)
        ("latex_inline_dollar", re.compile(r"(?<!\\)\$(?!\s)(?:\\.|[^\$\n])+(?<!\s)\$")),
        # Fenced markdown code blocks ```...```
        ("code_block", re.compile(r"```[\s\S]*?```")),
        # Inline code `...`
        ("code_inline", re.compile(r"`[^`\n]+`")),
        # Academic bracketed citations: [1], [1, 2], [1-4], [Smith et al., 2023]
        ("citation", re.compile(r"\[(?:\d+(?:[–\-,\s]+\d+)*|[A-Z][a-zA-Z\s]+(?:et al\.)?,?\s*\d{4})\]")),
    ]

    def mask(self, text: str) -> Tuple[str, List[Dict[str, Any]]]:
        """
        Replaces protected elements with placeholders sequentially.
        """
        protected_blocks: List[Dict[str, Any]] = []
        counter = 0
        current_text = text

        for block_type, pattern in self.PATTERNS:
            def _replacer(match: re.Match) -> str:
                nonlocal counter
                raw_content = match.group(0)
                placeholder = f"{self.PLACEHOLDER_PREFIX}{counter}{self.PLACEHOLDER_SUFFIX}"
                counter += 1

                protected_blocks.append({
                    "placeholder": placeholder,
                    "raw": raw_content,
                    "type": block_type,
                    "start": match.start(),
                    "end": match.end()
                })
                return placeholder

            current_text = pattern.sub(_replacer, current_text)

        return current_text, protected_blocks

    def unmask(self, text: str, protected_blocks: List[Dict[str, Any]]) -> str:
        """
        Restores placeholders back to original protected blocks.
        Uses exact replacement first, then lambda replacement for spaced placeholders.
        """
        unmasked = text
        for item in protected_blocks:
            placeholder = item["placeholder"]
            raw = item["raw"]
            if placeholder in unmasked:
                unmasked = unmasked.replace(placeholder, raw)
            else:
                # Handle spaced artifacts e.g. "__ WAIMS_PROT_0 __"
                relaxed_pattern = re.escape(placeholder).replace(r"\_", r"[\s\_]*\_[\s\_]*")
                unmasked = re.sub(relaxed_pattern, lambda _, r=raw: r, unmasked)
        return unmasked
