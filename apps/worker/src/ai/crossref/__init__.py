from .xml_generator import generate_crossref_xml, escape_xml
from .deposit_client import CrossrefDepositClient
from .scholar_validator import generate_scholar_meta_tags, validate_google_scholar_compliance

__all__ = [
    "generate_crossref_xml",
    "escape_xml",
    "CrossrefDepositClient",
    "generate_scholar_meta_tags",
    "validate_google_scholar_compliance",
]
