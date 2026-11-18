import type { OnixProduct } from '@waims/types';

function escapeXml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface OnixFeedOptions {
  senderName?: string;
  senderEmail?: string;
  timestamp?: string;
}

/**
 * Generates an ONIX for Books Release 3.0 compliant XML feed.
 * Widely used by Google Play Books, Amazon KDP, and Indian aggregator partners (Flipkart / Repro).
 */
export function generateOnix3Xml(
  product: OnixProduct,
  options: OnixFeedOptions = {}
): string {
  const sender = options.senderName || 'WAIMS Academic Press';
  const email = options.senderEmail || 'distribution@waims.org';
  const sentDateTime = options.timestamp || new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);

  const xmlLines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<ONIXMessage release="3.0" xmlns="http://ns.editeur.org/onix/3.0/reference">',
    '  <Header>',
    '    <Sender>',
    `      <SenderName>${escapeXml(sender)}</SenderName>`,
    `      <EmailAddress>${escapeXml(email)}</EmailAddress>`,
    '    </Sender>',
    `    <SentDateTime>${sentDateTime}</SentDateTime>`,
    '    <DefaultCurrencyCode>INR</DefaultCurrencyCode>',
    '  </Header>',
    '  <Product>',
    `    <RecordReference>${escapeXml(product.recordReference)}</RecordReference>`,
    '    <NotificationType>03</NotificationType>', // Early notification / advance publication
    '    <ProductIdentifier>',
    '      <ProductIDType>15</ProductIDType>', // ISBN-13
    `      <IDValue>${escapeXml(product.isbn13)}</IDValue>`,
    '    </ProductIdentifier>',
    '    <DescriptiveDetail>',
    '      <ProductComposition>00</ProductComposition>', // Single-component retail item
    `      <ProductForm>${escapeXml(product.productForm)}</ProductForm>`, // EA: Digital, BC: Paperback
    '      <TitleDetail>',
    '        <TitleType>01</TitleType>', // Distinctive title
    '        <TitleElement>',
    '          <TitleElementLevel>01</TitleElementLevel>',
    `          <TitleText>${escapeXml(product.title)}</TitleText>`,
  ];

  if (product.subtitle) {
    xmlLines.push(`          <Subtitle>${escapeXml(product.subtitle)}</Subtitle>`);
  }

  xmlLines.push(
    '        </TitleElement>',
    '      </TitleDetail>'
  );

  // Contributors
  product.contributors.forEach((c, idx) => {
    const seq = idx === 0 ? '01' : String(idx + 1).padStart(2, '0');
    const roleCode = c.role === 'author' ? 'A01' : c.role === 'editor' ? 'B01' : 'E07';
    xmlLines.push(
      '      <Contributor>',
      `        <SequenceNumber>${seq}</SequenceNumber>`,
      `        <ContributorRole>${roleCode}</ContributorRole>`,
      `        <PersonName>${escapeXml(c.name)}</PersonName>`
    );
    if (c.biography) {
      xmlLines.push(`        <BiographicalNote>${escapeXml(c.biography)}</BiographicalNote>`);
    }
    xmlLines.push('      </Contributor>');
  });

  // Language
  xmlLines.push(
    '      <Language>',
    '        <LanguageRole>01</LanguageRole>',
    `        <LanguageCode>${product.language === 'hi' ? 'hin' : product.language === 'sa' ? 'san' : 'eng'}</LanguageCode>`,
    '      </Language>',
    '      <Subject>',
    '        <SubjectSchemeIdentifier>10</SubjectSchemeIdentifier>', // BISAC
    `        <SubjectCode>${escapeXml(product.subjectCodeBisac)}</SubjectCode>`,
    '      </Subject>',
    '      <Subject>',
    '        <SubjectSchemeIdentifier>93</SubjectSchemeIdentifier>', // THEMA
    `        <SubjectCode>${escapeXml(product.subjectCodeThema)}</SubjectCode>`,
    '      </Subject>',
    '      <TextContent>',
    '        <TextType>03</TextType>', // Main description
    '        <ContentAudience>00</ContentAudience>',
    `        <Text textformat="05">${escapeXml(product.description)}</Text>`,
    '      </TextContent>',
    '    </DescriptiveDetail>',
    '    <PublishingDetail>',
    '      <Imprint>',
    `        <ImprintName>${escapeXml(product.publisher)}</ImprintName>`,
    '      </Imprint>',
    '      <Publisher>',
    '        <PublishingRole>01</PublishingRole>',
    `        <PublisherName>${escapeXml(product.publisher)}</PublisherName>`,
    '      </Publisher>',
    '      <CityOfPublication>Varanasi</CityOfPublication>',
    '      <PublishingDate>',
    '        <PublishingDateRole>01</PublishingDateRole>',
    `        <Date dateformat="00">${escapeXml(product.publicationDate)}</Date>`,
    '      </PublishingDate>',
    '    </PublishingDetail>',
    '    <ProductSupply>',
    '      <SupplyDetail>',
    '        <ProductAvailability>20</ProductAvailability>', // Available
    '        <Price>',
    '          <PriceType>01</PriceType>', // RRP including tax
    `          <PriceAmount>${product.priceInr.toFixed(2)}</PriceAmount>`,
    '          <CurrencyCode>INR</CurrencyCode>',
    '        </Price>',
    '        <Price>',
    '          <PriceType>01</PriceType>',
    `          <PriceAmount>${product.priceUsd.toFixed(2)}</PriceAmount>`,
    '          <CurrencyCode>USD</CurrencyCode>',
    '        </Price>',
    '      </SupplyDetail>',
    '    </ProductSupply>',
    '  </Product>',
    '</ONIXMessage>'
  );

  return xmlLines.join('\n');
}
