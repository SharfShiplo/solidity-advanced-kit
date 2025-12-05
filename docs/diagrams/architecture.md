# Architecture Diagrams

## System Architecture

```mermaid
graph TB
    subgraph "Application Layer"
        V[Vault<br/>Upgradeable]
        M[MerkleAirdrop]
        T[AdvancedERC20]
    end
    
    subgraph "Access Control"
        R[RBAC<br/>Hierarchical]
    end
    
    subgraph "Utilities"
        B[BitMap]
        E[Errors]
        C[Constants]
    end
    
    V --> R
    V --> T
    M --> T
    T --> R
    V --> B
    M --> B
    T --> E
    V --> E
    M --> E
    R --> E
    T --> C
    R --> C
```

## UUPS Upgrade Flow

```mermaid
sequenceDiagram
    participant User
    participant Proxy
    participant V1 as Vault V1
    participant V2 as Vault V2
    
    User->>Proxy: deposit()
    Proxy->>V1: delegatecall
    V1-->>Proxy: state updated
    
    Note over Proxy,V2: Upgrade Process
    User->>Proxy: upgradeTo(V2)
    Proxy->>V2: new implementation
    
    User->>Proxy: getEffectiveBalance()
    Proxy->>V2: delegatecall
    V2-->>User: result with multiplier
```

## RBAC Role Hierarchy

```mermaid
graph TD
    A[ADMIN_ROLE] --> M[MANAGER_ROLE]
    M --> U[USER_ROLE]
    A --> MI[MINTER_ROLE]
    A --> BI[BURNER_ROLE]
    
    style A fill:#ff6b6b
    style M fill:#4ecdc4
    style U fill:#95e1d3
    style MI fill:#fce38a
    style BI fill:#fce38a
```

## Merkle Tree Structure

```mermaid
graph TD
    R[Root Hash] --> AB[Hash AB]
    R --> CD[Hash CD]
    AB --> A[Leaf A<br/>addr1 + amount1]
    AB --> B[Leaf B<br/>addr2 + amount2]
    CD --> C[Leaf C<br/>addr3 + amount3]
    CD --> D[Leaf D<br/>addr4 + amount4]
    
    style R fill:#ffd93d
    style A fill:#6bcf7f
    style B fill:#6bcf7f
    style C fill:#6bcf7f
    style D fill:#6bcf7f
```

## Claim Flow

```mermaid
sequenceDiagram
    participant User
    participant Contract
    participant Bitmap
    participant Token
    
    User->>Contract: claim(amount, proof)
    Contract->>Contract: Check claim period
    Contract->>Bitmap: hasClaimed(user)
    Bitmap-->>Contract: false
    Contract->>Contract: Verify merkle proof
    Contract->>Bitmap: set(user)
    Contract->>Token: transfer(user, amount)
    Token-->>User: tokens received
```

## Storage Layout (V1 → V2)

```mermaid
graph LR
    subgraph "Vault V1 Storage"
        V1S0[Slot 0: token]
        V1S1[Slot 1: rbac]
        V1S2[Slot 2: balances]
        V1G[Slots 3-52: gap]
    end
    
    subgraph "Vault V2 Storage"
        V2S0[Slot 0: token]
        V2S1[Slot 1: rbac]
        V2S2[Slot 2: balances]
        V2G[Slots 3-52: gap]
        V2S53[Slot 53: rewardMultiplier]
        V2S54[Slot 54: globalMultiplier]
        V2G2[Slots 55-104: gap]
    end
    
    V1S0 -.->|Preserved| V2S0
    V1S1 -.->|Preserved| V2S1
    V1S2 -.->|Preserved| V2S2
    V1G -.->|Preserved| V2G
```

