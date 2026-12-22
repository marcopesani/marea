import { defineRegistry } from "@json-render/react";
import { catalog } from "./catalog";

const cardColors = {
  sky: "bg-sky-100 text-sky-950",
  teal: "bg-teal-100 text-teal-950",
  violet: "bg-violet-100 text-violet-950",
  rose: "bg-rose-100 text-rose-950",
  amber: "bg-amber-100 text-amber-950",
};

export const { registry } = defineRegistry(catalog, {
  components: {
    Card: ({ props, children }) => (
      <section
        className={`flex flex-col gap-3 rounded-2xl p-6 ${cardColors[props.color]}`}
      >
        <h2 className="text-2xl font-bold">{props.title}</h2>
        {children}
      </section>
    ),
    Text: ({ props }) => <p>{props.content}</p>,
  },
});
