export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Obsidian Vault Bridge Local API",
    version: "0.1.0",
  },
  servers: [
    {
      url: "http://127.0.0.1:3077",
    },
  ],
  paths: {
    "/api/health": {
      get: {
        summary: "Health check",
        responses: {
          "200": jsonResponse("Health response"),
        },
      },
    },
    "/api/config/public": {
      get: {
        summary: "Public configuration and capabilities",
        responses: {
          "200": jsonResponse("Public config response"),
        },
      },
    },
    "/api/openapi.json": {
      get: {
        summary: "OpenAPI document",
        responses: {
          "200": jsonResponse("OpenAPI document"),
        },
      },
    },
    "/api/notes/read": {
      get: {
        summary: "Read a Markdown note",
        parameters: [queryParameter("path", true)],
        responses: {
          "200": jsonResponse("Read note response"),
        },
      },
    },
    "/api/capture": {
      post: {
        summary: "Capture text in Inbox",
        requestBody: jsonBody({
          required: ["content"],
          properties: {
            content: stringSchema(),
            title: stringSchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/notes/create": {
      post: {
        summary: "Create a Markdown note",
        requestBody: jsonBody({
          required: ["title"],
          properties: {
            path: stringSchema(),
            folder: stringSchema(),
            title: stringSchema(),
            type: noteTypeSchema(),
            body: stringSchema(),
            tags: stringArraySchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/notes/create-from-template": {
      post: {
        summary: "Create a note from a vault template",
        requestBody: jsonBody({
          required: ["folder", "title", "template"],
          properties: {
            folder: stringSchema(),
            title: stringSchema(),
            template: stringSchema(),
            variables: {
              type: "object",
              additionalProperties: {
                type: ["string", "number", "boolean", "null"],
              },
            },
            type: noteTypeSchema(),
            tags: stringArraySchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/daily/create": {
      post: {
        summary: "Create a daily note from the default daily template",
        requestBody: jsonBody({
          properties: {
            date: stringSchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/notes/append": {
      post: {
        summary: "Append content to a note or heading",
        requestBody: jsonBody({
          required: ["path", "content"],
          properties: {
            path: stringSchema(),
            content: stringSchema(),
            heading: stringSchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/notes/update-section": {
      post: {
        summary: "Update a note section by heading",
        requestBody: jsonBody({
          required: ["path", "heading", "mode", "content"],
          properties: {
            path: stringSchema(),
            heading: stringSchema(),
            mode: {
              type: "string",
              enum: ["replace", "append", "prepend"],
            },
            content: stringSchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/notes/link": {
      post: {
        summary: "Create a wikilink between notes",
        requestBody: jsonBody({
          required: ["sourcePath", "targetPath"],
          properties: {
            sourcePath: stringSchema(),
            targetPath: stringSchema(),
            heading: stringSchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/notes/suggest-links": {
      get: {
        summary: "Suggest related notes for a source note",
        parameters: [
          queryParameter("path", true),
          queryParameter("limit", false),
        ],
        responses: {
          "200": jsonResponse("Suggested links response"),
        },
      },
    },
    "/api/notes/trash": {
      post: {
        summary: "Move a note to the logical trash with confirmation",
        requestBody: jsonBody({
          required: ["path"],
          properties: {
            path: stringSchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
            confirmationToken: stringSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/notes/summarize": {
      post: {
        summary: "Create a summary note",
        requestBody: jsonBody({
          required: ["path"],
          properties: {
            path: stringSchema(),
            targetFolder: stringSchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/search": {
      get: {
        summary: "Search notes lexically",
        parameters: [
          queryParameter("q", true),
          queryParameter("folder", false),
          {
            name: "limit",
            in: "query",
            required: false,
            schema: {
              type: "integer",
              minimum: 1,
            },
          },
        ],
        responses: {
          "200": jsonResponse("Search response"),
        },
      },
    },
    "/api/folders/create": {
      post: {
        summary: "Create a folder inside the vault",
        requestBody: jsonBody({
          required: ["path"],
          properties: {
            path: stringSchema(),
            source: sourceSchema(),
            dryRun: booleanSchema(),
          },
        }),
        responses: {
          "200": jsonResponse("Operation response"),
        },
      },
    },
    "/api/audit/logs": {
      get: {
        summary: "Read audit events",
        responses: {
          "200": jsonResponse("Audit response"),
        },
      },
    },
    "/api/metrics": {
      get: {
        summary: "Read in-memory API metrics",
        responses: {
          "200": jsonResponse("Metrics response"),
        },
      },
    },
  },
} as const;

function jsonBody(schema: {
  required?: string[];
  properties: Record<string, unknown>;
}) {
  return {
    required: true,
    content: {
      "application/json": {
        schema: {
          type: "object",
          required: schema.required ?? [],
          properties: schema.properties,
          additionalProperties: false,
        },
      },
    },
  };
}

function jsonResponse(description: string) {
  return {
    description,
    content: {
      "application/json": {
        schema: {
          type: "object",
        },
      },
    },
  };
}

function queryParameter(name: string, required: boolean) {
  return {
    name,
    in: "query",
    required,
    schema: stringSchema(),
  };
}

function stringSchema() {
  return {
    type: "string",
    minLength: 1,
  };
}

function booleanSchema() {
  return {
    type: "boolean",
  };
}

function stringArraySchema() {
  return {
    type: "array",
    items: stringSchema(),
  };
}

function sourceSchema() {
  return {
    type: "string",
    enum: ["manual", "chatgpt", "plugin", "transport", "system"],
  };
}

function noteTypeSchema() {
  return {
    type: "string",
    enum: [
      "note",
      "daily",
      "project",
      "summary",
      "capture",
      "reference",
      "index",
    ],
  };
}
