import type { ReactNode } from "react";

import { Link as MuiLink, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const LIST_ITEM_PATTERN = /^(\s*)(?:-|(\d+)\.)\s+(.*)$/;
const LINK_PATTERN =
  /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[\w!#$%&'*+,./:;=?@~-]+)/g;

const BlocksStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const ParagraphTypography = styled(Typography)({
  overflowWrap: "anywhere",
  whiteSpace: "pre-line",
});

const StyledList = styled("ul")(({ theme }) => ({
  ...theme.typography.body2,
  margin: 0,
  overflowWrap: "anywhere",
  paddingInlineStart: theme.spacing(3),

  "&:is(ul)": { listStyleType: "disc" },
  "&:is(ol)": { listStyleType: "decimal" },

  "& > li + li": { marginTop: theme.spacing(0.5) },
}));

interface ListItem {
  children: string[];
  text: string;
}

type Block =
  | { text: string; type: "paragraph" }
  | { items: ListItem[]; start?: number; type: "list" };

const indentOf = (line: string) => line.length - line.trimStart().length;

const toBlocks = (lines: string[]): Block[] => {
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const endParagraph = () => {
    if (paragraph.length)
      blocks.push({ text: paragraph.join("\n"), type: "paragraph" });
    paragraph = [];
  };

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const match = LIST_ITEM_PATTERN.exec(line);

    if (!match) {
      if (line.trim()) paragraph.push(line.trim());
      else endParagraph();
      continue;
    }

    endParagraph();

    const [, { length: indent }, number, text] = match;
    const items: ListItem[] = [{ children: [], text }];

    while (index + 1 < lines.length) {
      const next = lines[index + 1];
      const nextMatch = LIST_ITEM_PATTERN.exec(next);

      if (next.trim() && indentOf(next) > indent)
        items[items.length - 1].children.push(next);
      else if (
        nextMatch &&
        nextMatch[1].length === indent &&
        !nextMatch[2] === !number
      )
        items.push({ children: [], text: nextMatch[3] });
      else break;

      index++;
    }

    blocks.push({
      items,
      start: number ? Number(number) : undefined,
      type: "list",
    });
  }

  endParagraph();

  return blocks;
};

const renderInline = (text: string): ReactNode[] => {
  const nodes: ReactNode[] = [];
  let position = 0;

  for (const match of text.matchAll(LINK_PATTERN)) {
    const [matched, label, labelledHref, bareHref] = match;

    nodes.push(
      text.slice(position, match.index),
      <MuiLink
        href={labelledHref ?? bareHref}
        key={match.index}
        rel="noopener noreferrer"
        target="_blank"
      >
        {label ?? bareHref}
      </MuiLink>,
    );
    position = match.index + matched.length;
  }

  return [...nodes, text.slice(position)];
};

const renderBlocks = (lines: string[]) =>
  toBlocks(lines).map((block, index) =>
    block.type === "paragraph" ? (
      <ParagraphTypography key={index} variant="body2">
        {renderInline(block.text)}
      </ParagraphTypography>
    ) : (
      <StyledList
        as={block.start === undefined ? "ul" : "ol"}
        key={index}
        {...(block.start !== undefined && { start: block.start })}
      >
        {block.items.map(({ children, text }, itemIndex) => (
          <li key={itemIndex}>
            {renderInline(text)}
            {renderBlocks(children)}
          </li>
        ))}
      </StyledList>
    ),
  );

interface FormattedTextProps {
  children: string;
}

const FormattedText = ({ children }: FormattedTextProps) => (
  <BlocksStack>{renderBlocks(children.split("\n"))}</BlocksStack>
);

export default FormattedText;
