import html
import time
from typing import Dict, Any, Tuple


def escape_xml(text: str) -> str:
    if not text:
        return ""
    return html.escape(str(text))


def generate_crossref_xml(
    book: Dict[str, Any],
    batch_id: str = None,
    depositor_name: str = "WAIMS Automation Engine",
    depositor_email: str = "doi-admin@waims.org",
    timestamp: int = None,
) -> Tuple[str, str]:
    """Generates Crossref Schema 5.3.1 XML for a book and its chapters."""
    ts = timestamp or int(time.time() * 1000)
    b_id = batch_id or f"waims_batch_{book.get('book_id', 'book')}_{ts}"

    publisher = book.get("publisher", "WAIMS Academic Press")
    language = book.get("language", "en")

    xml_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<doi_batch version="5.3.1"',
        '  xmlns="http://www.crossref.org/schema/5.3.1"',
        '  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"',
        '  xsi:schemaLocation="http://www.crossref.org/schema/5.3.1 http://www.crossref.org/schemas/crossref5.3.1.xsd">',
        '  <head>',
        f'    <doi_batch_id>{escape_xml(b_id)}</doi_batch_id>',
        f'    <timestamp>{ts}</timestamp>',
        '    <depositor>',
        f'      <depositor_name>{escape_xml(depositor_name)}</depositor_name>',
        f'      <email_address>{escape_xml(depositor_email)}</email_address>',
        '    </depositor>',
        f'    <registrant>{escape_xml(publisher)}</registrant>',
        '  </head>',
        '  <body>',
        '    <book book_type="monograph">',
        f'      <book_metadata language="{escape_xml(language)}">',
        '        <contributors>',
    ]

    for c in book.get("contributors", []):
        seq = c.get("sequence", "additional")
        role = c.get("role", "author")
        xml_lines.append(f'          <person_name sequence="{seq}" contributor_role="{role}">')
        xml_lines.append(f'            <given_name>{escape_xml(c.get("first_name", ""))}</given_name>')
        xml_lines.append(f'            <surname>{escape_xml(c.get("last_name", ""))}</surname>')
        if c.get("orcid"):
            xml_lines.append(f'            <ORCID>{escape_xml(c["orcid"])}</ORCID>')
        if c.get("affiliation"):
            xml_lines.append('            <affiliations>')
            xml_lines.append('              <institution>')
            xml_lines.append(f'                <institution_name>{escape_xml(c["affiliation"])}</institution_name>')
            xml_lines.append('              </institution>')
            xml_lines.append('            </affiliations>')
        xml_lines.append('          </person_name>')

    xml_lines.extend([
        '        </contributors>',
        '        <titles>',
        f'          <title>{escape_xml(book.get("title", ""))}</title>',
    ])
    if book.get("subtitle"):
        xml_lines.append(f'          <subtitle>{escape_xml(book["subtitle"])}</subtitle>')
    xml_lines.append('        </titles>')

    pub_year = book.get("publication_year", 2026)
    pub_month = str(book.get("publication_month", 1)).zfill(2)
    pub_day = str(book.get("publication_day", 1)).zfill(2)

    xml_lines.extend([
        '        <publication_date>',
        f'          <month>{pub_month}</month>',
        f'          <day>{pub_day}</day>',
        f'          <year>{pub_year}</year>',
        '        </publication_date>',
    ])

    if book.get("isbn"):
        xml_lines.append(f'        <isbn>{escape_xml(book["isbn"])}</isbn>')

    xml_lines.extend([
        '        <publisher>',
        f'          <publisher_name>{escape_xml(publisher)}</publisher_name>',
        '        </publisher>',
        '        <doi_data>',
        f'          <doi>{escape_xml(book.get("doi", ""))}</doi>',
        f'          <resource>{escape_xml(book.get("resource_pdp_url", ""))}</resource>',
        '        </doi_data>',
        '      </book_metadata>',
    ])

    # Chapters
    for ch in book.get("chapters", []):
        xml_lines.extend([
            '      <content_item component_type="chapter" level_sequence_number="1">',
            '        <contributors>',
        ])
        for c in ch.get("contributors", []):
            seq = c.get("sequence", "additional")
            role = c.get("role", "author")
            xml_lines.append(f'          <person_name sequence="{seq}" contributor_role="{role}">')
            xml_lines.append(f'            <given_name>{escape_xml(c.get("first_name", ""))}</given_name>')
            xml_lines.append(f'            <surname>{escape_xml(c.get("last_name", ""))}</surname>')
            xml_lines.append('          </person_name>')
        xml_lines.extend([
            '        </contributors>',
            '        <titles>',
            f'          <title>{escape_xml(ch.get("title", ""))}</title>',
            '        </titles>',
        ])

        if ch.get("first_page"):
            xml_lines.append('        <pages>')
            xml_lines.append(f'          <first_page>{ch["first_page"]}</first_page>')
            if ch.get("last_page"):
                xml_lines.append(f'          <last_page>{ch["last_page"]}</last_page>')
            xml_lines.append('        </pages>')

        xml_lines.extend([
            '        <doi_data>',
            f'          <doi>{escape_xml(ch.get("doi", ""))}</doi>',
            f'          <resource>{escape_xml(ch.get("resource_pdp_url", ""))}</resource>',
            '        </doi_data>',
            '      </content_item>',
        ])

    xml_lines.extend([
        '    </book>',
        '  </body>',
        '</doi_batch>',
    ])

    return "\n".join(xml_lines), b_id
