# MCP Architecture

## Overview

MCP is a client-server protocol designed to enable AI applications to dynamically interact with external systems and context sources. The architecture is built on two primary layers.

## Two-Layer Architecture

### 1. Data Layer
- **Communication Protocol**: Uses JSON-RPC 2.0 for communication
- **Responsibilities**: Handles lifecycle management, server features, and client interactions
- **Core Primitives**: Defines three main "primitives" that servers can expose:
  - **Tools**: Executable functions that LLMs can call
  - **Resources**: Contextual data sources that provide information
  - **Prompts**: Interaction templates for structured communication

### 2. Transport Layer
- **Purpose**: Manages communication channels and authentication
- **Transport Mechanisms**:
  - **Stdio transport**: Local process communication
  - **Streamable HTTP transport**: Remote server communication

## Key Architectural Principles

- **Stateful Protocol**: Maintains connection state with capability negotiation
- **One-to-One Connections**: Each MCP client connects to a specific server
- **Dynamic Discovery**: Real-time discovery and execution of server capabilities
- **Real-Time Notifications**: Servers can dynamically update available functionality

## System Participants

### MCP Host
- The AI application that manages connections
- Orchestrates interactions between clients and servers
- Typically the LLM application or AI agent

### MCP Client  
- Maintains connection to a specific MCP server
- Handles protocol communication and data exchange
- Translates between host requests and server responses

### MCP Server
- Provides context and executable functionality
- Exposes tools, resources, and prompts to clients
- Can be local processes or remote services

## Communication Pattern

1. **Initialization**: Client and server negotiate protocol version and capabilities
2. **Discovery**: Client discovers available tools, resources, and prompts
3. **Execution**: Client calls specific tools or retrieves resources as needed
4. **Notifications** (Optional): Server sends real-time updates about capability changes

## Protocol Benefits

- **Flexibility**: Supports both local and remote server connections
- **Extensibility**: Easy to add new tools and resources
- **Standardization**: Common interface regardless of underlying implementation
- **Real-time**: Supports dynamic updates and notifications
- **Language Agnostic**: JSON-RPC allows implementation in any language

This architecture enables flexible, extensible context exchange between AI applications and external systems while maintaining a standardized interface.