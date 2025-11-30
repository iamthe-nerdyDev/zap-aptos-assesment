module deployer::vault {
    use std::signer;
    use std::string;
    use std::option;
    use aptos_framework::fungible_asset::{Self, MintRef, TransferRef, BurnRef, Metadata};
    use aptos_framework::object::{Self, Object};
    use aptos_framework::primary_fungible_store;

    const E_NOT_OWNER: u64 = 1;
    const E_INSUFFICIENT_BALANCE: u64 = 2;
    const E_VAULT_NOT_INITIALIZED: u64 = 3;

    const DECIMALS: u8 = 8;
    const MINT_AMOUNT: u64 = 5000000000; // 50 * 10^8

    #[resource_group_member(group = aptos_framework::object::ObjectGroup)]
    struct TokenRefs has key {
        mint_ref: MintRef,
        transfer_ref: TransferRef,
        burn_ref: BurnRef,
    }

    #[event]
    struct MintEvent has drop, store {
        to: address,
        amount: u64,
    }

    #[event]
    struct DepositEvent has drop, store {
        user: address,
        amount: u64,
        new_vault_balance: u64,
    }

    #[event]
    struct WithdrawEvent has drop, store {
        to: address,
        amount: u64,
        new_vault_balance: u64,
    }

    #[resource_group_member(group = aptos_framework::object::ObjectGroup)]
    struct VaultInfo has key {
        owner: address,
    }

    public entry fun initialize(admin: &signer) {
        let admin_addr = signer::address_of(admin);

        let constructor_ref = &object::create_named_object(admin, b"VAULT_TOKEN");
        
        primary_fungible_store::create_primary_store_enabled_fungible_asset(
            constructor_ref,
            option::none(),
            string::utf8(b"Vault Token"),
            string::utf8(b"VLT"),
            DECIMALS,
            string::utf8(b"https://example.com/icon.png"),
            string::utf8(b"https://example.com"),
        );

        let mint_ref = fungible_asset::generate_mint_ref(constructor_ref);
        let transfer_ref = fungible_asset::generate_transfer_ref(constructor_ref);
        let burn_ref = fungible_asset::generate_burn_ref(constructor_ref);

        let token_signer = &object::generate_signer(constructor_ref);
        move_to(token_signer, TokenRefs {
            mint_ref,
            transfer_ref,
            burn_ref,
        });

        move_to(token_signer, VaultInfo {
            owner: admin_addr,
        });
    }

    public fun get_metadata(): Object<Metadata> {
        let token_address = object::create_object_address(&@deployer, b"VAULT_TOKEN");
        object::address_to_object<Metadata>(token_address)
    }

     public fun get_vault_balance(): u64 {
        let metadata = get_metadata();
        let token_address = object::object_address(&metadata);
        primary_fungible_store::balance(token_address, metadata)
    }

    public entry fun mint(user: &signer) acquires TokenRefs {
        let metadata = get_metadata();
        let token_address = object::object_address(&metadata);
        
        assert!(exists<TokenRefs>(token_address), E_VAULT_NOT_INITIALIZED);
        
        let refs = borrow_global<TokenRefs>(token_address);
        let tokens = fungible_asset::mint(&refs.mint_ref, MINT_AMOUNT);

        let user_addr = signer::address_of(user);
        primary_fungible_store::deposit(user_addr, tokens);

        0x1::event::emit(MintEvent {
            to: user_addr,
            amount: MINT_AMOUNT,
        });
    }

    public entry fun deposit(user: &signer, amount: u64) {
        let metadata = get_metadata();
        let token_address = object::object_address(&metadata);
        
        assert!(exists<VaultInfo>(token_address), E_VAULT_NOT_INITIALIZED);
        
        let user_addr = signer::address_of(user);
        
        primary_fungible_store::transfer(user, metadata, token_address, amount);

        0x1::event::emit(DepositEvent {
            user: user_addr,
            amount,
            new_vault_balance: get_vault_balance(),
        });
    }

   public entry fun withdraw(owner: &signer, recipient: address, amount: u64) acquires VaultInfo, TokenRefs {
        let metadata = get_metadata();
        let token_address = object::object_address(&metadata);
        
        assert!(exists<VaultInfo>(token_address), E_VAULT_NOT_INITIALIZED);
        
        let vault_info = borrow_global<VaultInfo>(token_address);
        let owner_addr = signer::address_of(owner);
        
        assert!(owner_addr == vault_info.owner, E_NOT_OWNER);
        
        let vault_balance = primary_fungible_store::balance(token_address, metadata);
        assert!(vault_balance >= amount, E_INSUFFICIENT_BALANCE);
        
        let refs = borrow_global<TokenRefs>(token_address);
        let vault_store = primary_fungible_store::primary_store(token_address, metadata);
        let tokens = fungible_asset::withdraw_with_ref(&refs.transfer_ref, vault_store, amount);
        
        primary_fungible_store::deposit(recipient, tokens);

        0x1::event::emit(WithdrawEvent {
            to: recipient,
            amount,
            new_vault_balance: get_vault_balance(),
        });
    }

    #[view]
    public fun get_balance(): u64 {
        return get_vault_balance()
    }

    #[view]
    public fun get_user_balance(user: address): u64 {
        let metadata = get_metadata();
        primary_fungible_store::balance(user, metadata)
    }
}