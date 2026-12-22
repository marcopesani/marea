import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { z } from "zod";

export const catalog = defineCatalog(schema, {
  components: {
    Card: {
      props: z.object({
        title: z.string(),
        color: z.enum(["sky", "teal", "violet", "rose", "amber"]),
      }),
      slots: ["default"],
      description: "Colored container with a title",
    },
    Text: {
      props: z.object({ content: z.string() }),
      description: "Short paragraph of text",
    },
  },
  actions: {},
});
