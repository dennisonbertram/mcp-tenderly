# MCP Core Concepts

## The Three Core Primitives

MCP defines three core "primitives" that servers can expose to clients:

### 1. Resources

**Purpose**: Provide contextual data to language models

**Characteristics**:
- Uniquely identified by URI (Universal Resource Identifier)
- Application-driven exposure with flexible interaction methods
- Support for both text and binary content
- Optional metadata annotations (audience, priority, last modified)

**Resource Types**:

**Text Content**:
```json
{
  "uri": "file:///project/src/main.rs",
  "name": "main.rs", 
  "title": "Rust Software Application Main File",
  "mimeType": "text/x-rust",
  "text": "fn main() { println!(\"Hello world!\"); }"
}
```

**Binary Content**:
- Supports base64-encoded data
- Includes metadata like name and MIME type
- Useful for images, documents, and other binary files

**Features**:
- Pagination support for large resources
- Subscription to resource changes
- Various URI schemes (https://, file://, git://)
- Search and filtering capabilities

### 2. Tools

**Purpose**: Enable language models to interact with external systems

**Characteristics**:
- Model-controlled: AI can automatically discover and invoke tools
- Uniquely identified by name
- Include input/output schema definitions
- Require human oversight for trust and safety

**Tool Components**:
- `name`: Unique identifier
- `title`: Human-readable name  
- `description`: Functionality explanation
- `inputSchema`: JSON Schema defining expected parameters
- `outputSchema`: Optional schema for output validation

**Example Tool Definition**:
```json
{
  "name": "get_weather",
  "title": "Weather Information Provider", 
  "description": "Get current weather information for a location",
  "inputSchema": {
    "type": "object",
    "properties": {
      "location": {
        "type": "string",
        "description": "City name or zip code"
      }
    },
    "required": ["location"]
  }
}
```

**Invocation Process**:
1. Client sends `tools/list` to discover available tools
2. Client sends `tools/call` to execute a specific tool
3. Tools can return text, images, audio, or resource links

**Security Requirements**:
- Input validation by servers
- Access controls implementation
- Rate limiting for tool invocations
- User confirmation for sensitive operations

### 3. Prompts

**Purpose**: Provide interaction templates and structured workflows

**Characteristics**:
- Templated messages for consistent communication
- Support parameterization for dynamic content
- Enable structured workflows between models and users
- Can include context and instructions for specific tasks

## Protocol Communication

### Message Format
- Uses **JSON-RPC 2.0** for all communication
- Supports both request/response and notification patterns
- Stateful connections with capability negotiation

### Version Management
- String-based identifiers in format `YYYY-MM-DD`
- Current version: `2025-06-18`
- Backwards compatibility considerations
- Version negotiation during initialization

### Security Principles
- **User consent and control**: Users must approve access and actions
- **Data privacy**: Minimal data exposure and secure handling
- **Tool safety**: Validation and human oversight for tool execution
- **Limited server visibility**: Servers don't see full conversation context

## Implementation Patterns

### Discovery Pattern
1. Client connects to server
2. Negotiate protocol version and capabilities
3. Discover available resources, tools, and prompts
4. Execute operations as needed

### Notification Pattern
- Servers can send real-time updates
- Resource changes, tool availability updates
- Subscription-based notifications

### Error Handling
- Standard JSON-RPC error responses
- Graceful degradation for unsupported features
- Clear error messages and recovery suggestions

This architecture enables flexible, secure, and standardized integration between AI applications and external systems.