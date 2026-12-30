export const parseDiningRules = (description: string) => {
  const [intro = ""] = description.trim().split(/\n\s*\n/, 1);
  const [tagsLine = ""] =
    /^#\S+([^\S\n]+#\S+)*[^\S\n]*(?=\n|$)/.exec(intro) ?? [];

  return {
    details: description.trim().slice(intro.length).trim(),
    highlights: intro.slice(tagsLine.length).trim(),
    tags: tagsLine.match(/#\S+/g)?.map((tag) => tag.slice(1)) ?? [],
  };
};
