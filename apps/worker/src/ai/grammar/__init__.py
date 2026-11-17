from src.ai.grammar.checker import GrammarCheckerEngine
from src.ai.grammar.hindi_spelling import HindiSpellChecker
from src.ai.grammar.hindi_grammar import HindiGrammarRules
from src.ai.grammar.english_rules import EnglishGrammarRules

default_grammar_engine = GrammarCheckerEngine()

__all__ = [
    "GrammarCheckerEngine",
    "HindiSpellChecker",
    "HindiGrammarRules",
    "EnglishGrammarRules",
    "default_grammar_engine",
]
