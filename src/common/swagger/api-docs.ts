import { applyDecorators, type Type } from '@nestjs/common';
import {
  ApiOperation,
  ApiResponse,
  type StandardSchemaObject,
} from '@nestjs/swagger';

/** OpenAPI docs for one route. Docs only — no effect on runtime. */
export interface RouteDoc {
  summary: string;
  description?: string;
  /** 200 response body. */
  ok?: StandardSchemaObject;
  /** 201 response body (POST). */
  created?: StandardSchemaObject;
  /** 202 response body (work queued, routes with `@HttpCode(HttpStatus.ACCEPTED)`). */
  accepted?: StandardSchemaObject;
  /** 204, no body (routes with `@HttpCode(HttpStatus.NO_CONTENT)`). */
  noContent?: boolean;
  /** Route-specific errors, e.g. `{ 404: 'Lead not found' }`. */
  errors?: Partial<Record<number, string>>;
}

type MethodKeys<T> = {
  [K in keyof T]: T[K] extends (...args: never[]) => unknown ? K : never;
}[keyof T];

export interface ControllerDocs {
  controller: Type;
  routes: Partial<Record<string, RouteDoc>>;
}

/**
 * Docs for a controller's routes, kept out of the controller file.
 * Keys are the controller's method names (type-checked: renaming a method breaks the build).
 * Registered in `setupSwagger()`.
 */
export function defineApiDocs<T>(
  controller: Type<T>,
  routes: { [K in MethodKeys<T>]?: RouteDoc },
): ControllerDocs {
  return { controller, routes: routes as ControllerDocs['routes'] };
}

/** Applies the docs as Swagger decorators on the controller methods. */
export function applyApiDocs(list: ControllerDocs[]): void {
  for (const { controller, routes } of list) {
    for (const [method, doc] of Object.entries(routes)) {
      if (!doc) continue;
      const descriptor = Object.getOwnPropertyDescriptor(
        controller.prototype,
        method,
      );
      if (!descriptor) {
        throw new Error(
          `API docs: ${controller.name}.${method} does not exist`,
        );
      }
      routeDocDecorator(doc)(controller.prototype, method, descriptor);
    }
  }
}

function routeDocDecorator(doc: RouteDoc) {
  const {
    summary,
    description,
    ok,
    created,
    accepted,
    noContent,
    errors = {},
  } = doc;
  return applyDecorators(
    ApiOperation({ summary, description }),
    ...(ok
      ? [ApiResponse({ status: 200, description: 'OK', standardSchema: ok })]
      : []),
    ...(created
      ? [
          ApiResponse({
            status: 201,
            description: 'Created',
            standardSchema: created,
          }),
        ]
      : []),
    ...(accepted
      ? [
          ApiResponse({
            status: 202,
            description: 'Accepted',
            standardSchema: accepted,
          }),
        ]
      : []),
    ...(noContent
      ? [ApiResponse({ status: 204, description: 'No content' })]
      : []),
    ...Object.entries(errors).map(([status, text]) =>
      ApiResponse({ status: Number(status), description: text }),
    ),
  );
}
