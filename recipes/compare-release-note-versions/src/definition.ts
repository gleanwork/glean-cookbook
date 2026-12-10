// A complete writable definition, without runtime IDs or publication state.
export const starter = {
  name: 'Release-Note Writer',
  description: 'Turn supplied PR summaries into release notes.',
  instructions: 'Turn supplied merged PR summaries into concise release notes.',
  tools: [
    {
      tool_provider_id: 'native',
      selected_tools: [
        {
          display_name: 'Code Search',
        },
        {
          display_name: 'User Memory Tool',
        },
      ],
      customisation_data: {
        skip_confirmation: true,
      },
    },
  ],
  skills: [
    {
      display_name: 'release-note-editor',
      main_content:
        '---\nname: release-note-editor\ndescription: Check release notes against the supplied merged PR summaries.\n---\n\nCheck each release-note item against its source summary. Use Code Search only to confirm a component name mentioned in the supplied summaries. Do not infer that a merged change has shipped. Flag unsupported claims, and never publish the notes.\n',
    },
  ],
  glean_search_config: {},
  trigger: {
    type: 'CHAT_MESSAGE',
  },
};
export const baseline = {
  ...starter,
  instructions:
    starter.instructions +
    ' Group changes by component and include the PR number for each item.',
};
export const candidate = {
  ...baseline,
  instructions:
    baseline.instructions +
    ' End each item with one sentence explaining what changed for the user.',
};
