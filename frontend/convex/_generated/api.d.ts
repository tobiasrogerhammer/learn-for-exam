/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as access from "../access.js";
import type * as auth from "../auth.js";
import type * as content from "../content.js";
import type * as http from "../http.js";
import type * as ideas from "../ideas.js";
import type * as lib_category from "../lib/category.js";
import type * as lib_frontMatter from "../lib/frontMatter.js";
import type * as lib_passages from "../lib/passages.js";
import type * as practice from "../practice.js";
import type * as progress from "../progress.js";
import type * as search from "../search.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  auth: typeof auth;
  content: typeof content;
  http: typeof http;
  ideas: typeof ideas;
  "lib/category": typeof lib_category;
  "lib/frontMatter": typeof lib_frontMatter;
  "lib/passages": typeof lib_passages;
  practice: typeof practice;
  progress: typeof progress;
  search: typeof search;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
