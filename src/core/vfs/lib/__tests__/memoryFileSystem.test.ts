import { MemoryBackend } from "../MemoryBackend";
import { describeFileSystem } from "./fileSystemConformance";

describeFileSystem("in-memory", {
  makeBackend: () => new MemoryBackend(),
});
