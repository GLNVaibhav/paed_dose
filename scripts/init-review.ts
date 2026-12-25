import { join } from "node:path";
import { reviewDirectory } from "../src/modules/protocol/review/gateway";
import { ReviewStore } from "../src/modules/protocol/review/store";
import { importRegistry } from "../src/modules/protocol/review/registry";

process.umask(0o077);
const store = new ReviewStore(join(reviewDirectory(), "review.sqlite"));
try {
  importRegistry(store);
  console.log("Imported review-only registry. No permissions, approvals or releases granted.");
} finally {
  store.close();
}
