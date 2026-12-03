import { handleSkyStory } from "@/features/healthclues/skystory/handler";
import { skyStoryBackend } from "@/features/healthclues/skystory/server-adapter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function dispatch(request: Request, context: { params: Promise<{ segments?: string[] }> }) {
  const { segments = [] } = await context.params;
  return handleSkyStory(skyStoryBackend, request, segments);
}

export {
  dispatch as GET, dispatch as HEAD, dispatch as POST, dispatch as PUT,
  dispatch as PATCH, dispatch as DELETE, dispatch as OPTIONS,
};
