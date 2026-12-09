import type { Glean } from '@gleanwork/api-client';

// The video's REST request sets draft: false. In @gleanwork/api-client 0.21.2,
// agents.create publishes by default and the create-request type has no draft field.
export const definition = {
  name: 'Benefits Helper',
  description: 'Answers benefits questions with links to the current policy.',
  instructions:
    'Answer benefits questions from the current policy. Ask which region applies when it matters. Use the policy-citation skill to link the source. Have Policy Checker verify the answer. If the policy is unclear, say so and use Expert search to suggest whom to ask.',
  tools: [
    {
      tool_provider_id: 'native',
      selected_tools: [
        {
          display_name: 'Ask User Questions',
        },
        {
          display_name: 'Expert Search',
        },
      ],
      customisation_data: {
        skip_confirmation: true,
      },
    },
  ],
  skills: [
    {
      display_name: 'policy-citation',
      main_content:
        '---\nname: policy-citation\ndescription: Cite the current benefits policy that supports an answer.\n---\n\nCheck the policy region and effective date. Link the policy title next to the claim it supports. If two policies disagree, point out the conflict instead of guessing.\n',
    },
  ],
  subagents: [
    {
      name: 'Policy Checker',
      description:
        'Checks whether the cited policy supports the proposed answer.',
      instructions:
        'Compare the answer with the cited policy. Check the region and effective date. Return a supported claim or identify what is missing.',
      glean_search_config: {},
    },
  ],
  glean_search_config: {},
  trigger: {
    type: 'CHAT_MESSAGE',
  },
} satisfies Parameters<Glean['agents']['create']>[0];
