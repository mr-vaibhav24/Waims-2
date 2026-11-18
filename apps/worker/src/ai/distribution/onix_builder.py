import html
import time
from typing import Dict, Any


def escape_xml(text: str) -> str:
    if not text:
        return ""
    return html.escape(str(text))


def generate_onix3_xml(product: Dict[str, Any], sender_name: str = "WAIMS Academic Press", sender_email: str = "distribution@waims.org") -> str:
    """Generates ONIX for Books Release 3.0 compliant XML feed."""
    sent_date_time = time.strftime("%Y%m%d%H%M%S", time.gmtime())

    xml_lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<ONIXMessage release="3.0" xmlns="http://ns.editeur.org/onix/3.0/reference">',
        '  <Header>',
        '    <Sender>',
        f'      <SenderName>{escape_xml(sender_name)}</SenderName>',
        f'      <EmailAddress>{escape_xml(sender_email)}</EmailAddress>',
        '    </Sender>',
        f'    <SentDateTime>{sent_date_time}</SentDateTime>',
        '    <DefaultCurrencyCode>INR</DefaultCurrencyCode>',
        '  </Header>',
        '  <Product>',
        f'    <RecordReference>{escape_xml(product.get("record_reference", "ref"))}</RecordReference>',
        '    <NotificationType>03</NotificationType>',
        '    <ProductIdentifier>',
        '      <ProductIDType>15</ProductIDType>',
        f'      <IDValue>{escape_xml(product.get("isbn13", ""))}</IDValue>',
        '    </ProductIdentifier>',
        '    <DescriptiveDetail>',
        '      <ProductComposition>00</ProductComposition>',
        f'      <ProductForm>{escape_xml(product.get("product_form", "EA"))}</ProductForm>',
        '      <TitleDetail>',
        '        <TitleType>01</TitleType>',
        '        <TitleElement>',
        '          <TitleElementLevel>01</TitleElementLevel>',
        f'          <TitleText>{escape_xml(product.get("title", ""))}</TitleText>',
    ]

    if product.get("subtitle"):
        xml_lines.append(f'          <Subtitle>{escape_xml(product["subtitle"])}</Subtitle>')

    xml_lines.extend([
        '        </TitleElement>',
        '      </TitleDetail>',
    ])

    for idx, c in enumerate(product.get("contributors", [])):
        seq = "01" if idx == 0 else str(idx + 1).zfill(2)
        role = "A01" if c.get("role") == "author" else "B01"
        xml_lines.extend([
            '      <Contributor>',
            f'        <SequenceNumber>{seq}</SequenceNumber>',
            f'        <ContributorRole>{role}</ContributorRole>',
            f'        <PersonName>{escape_xml(c.get("name", ""))}</PersonName>',
        ])
        if c.get("biography"):
            xml_lines.append(f'        <BiographicalNote>{escape_xml(c["biography"])}</BiographicalNote>')
        xml_lines.append('      </Contributor>')

    lang = product.get("language", "en")
    lang_code = "hin" if lang == "hi" else "san" if lang == "sa" else "eng"

    xml_lines.extend([
        '      <Language>',
        '        <LanguageRole>01</LanguageRole>',
        f'        <LanguageCode>{lang_code}</LanguageCode>',
        '      </Language>',
        '      <Subject>',
        '        <SubjectSchemeIdentifier>10</SubjectSchemeIdentifier>',
        f'        <SubjectCode>{escape_xml(product.get("subject_code_bisac", "LCO000000"))}</SubjectCode>',
        '      </Subject>',
        '      <Subject>',
        '        <SubjectSchemeIdentifier>93</SubjectSchemeIdentifier>',
        f'        <SubjectCode>{escape_xml(product.get("subject_code_thema", "JB"))}</SubjectCode>',
        '      </Subject>',
        '      <TextContent>',
        '        <TextType>03</TextType>',
        '        <ContentAudience>00</ContentAudience>',
        f'        <Text textformat="05">{escape_xml(product.get("description", ""))}</Text>',
        '      </TextContent>',
        '    </DescriptiveDetail>',
        '    <PublishingDetail>',
        '      <Imprint>',
        f'        <ImprintName>{escape_xml(product.get("publisher", "WAIMS Academic Press"))}</ImprintName>',
        '      </Imprint>',
        '      <Publisher>',
        '        <PublishingRole>01</PublishingRole>',
        f'        <PublisherName>{escape_xml(product.get("publisher", "WAIMS Academic Press"))}</PublisherName>',
        '      </Publisher>',
        '      <CityOfPublication>Varanasi</CityOfPublication>',
        '      <PublishingDate>',
        '        <PublishingDateRole>01</PublishingDateRole>',
        f'        <Date dateformat="00">{escape_xml(product.get("publication_date", "20260101"))}</Date>',
        '      </PublishingDate>',
        '    </PublishingDetail>',
        '    <ProductSupply>',
        '      <SupplyDetail>',
        '        <ProductAvailability>20</ProductAvailability>',
        '        <Price>',
        '          <PriceType>01</PriceType>',
        f'          <PriceAmount>{float(product.get("price_inr", 799.0)):.2f}</PriceAmount>',
        '          <CurrencyCode>INR</CurrencyCode>',
        '        </Price>',
        '        <Price>',
        '          <PriceType>01</PriceType>',
        f'          <PriceAmount>{float(product.get("price_usd", 19.99)):.2f}</PriceAmount>',
        '          <CurrencyCode>USD</CurrencyCode>',
        '        </Price>',
        '      </SupplyDetail>',
        '    </ProductSupply>',
        '  </Product>',
        '</ONIXMessage>',
    ])

    return "\n".join(xml_lines)

