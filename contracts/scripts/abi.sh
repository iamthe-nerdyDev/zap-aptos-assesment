#! /bin/bash

NETWORK="testnet"
MODULE_ADDRESS=""
MODULE_NAME="test"

usage() {
    echo "Usage: $0 --module-address <address> [options]"
    echo ""
    echo "Required:"
    echo "  --module-address <address>     Module address to fetch ABI from"
    echo ""
    echo "Options:"
    echo "  --network <network>            Network (default: testnet)"
    echo "  --module-name <name>           Module name (default: test)"
    echo "  --help                         Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 --module-address 0x1234567890abcdef --network testnet --module-name my_module"
    echo "  $0 --module-address 0x1234567890abcdef --network mainnet"
    exit 1
}

while [[ $# -gt 0 ]]; do
    case $1 in
        --network)
            NETWORK="$2"
            shift 2
            ;;
        --module-address)
            MODULE_ADDRESS="$2"
            shift 2
            ;;
        --module-name)
            MODULE_NAME="$2"
            shift 2
            ;;
        --help)
            usage
            ;;
        *)
            echo "Unknown option: $1"
            usage
            ;;
    esac
done

if [ -z "$MODULE_ADDRESS" ]; then
    echo "Error: Module address is required"
    usage
fi

mkdir -p abis

CONSTANT_NAME=$(echo "$MODULE_NAME" | tr '[:lower:]' '[:upper:]')_ABI
echo "export const $CONSTANT_NAME = $(curl -s S https://fullnode.$NETWORK.aptoslabs.com/v1/accounts/$MODULE_ADDRESS/module/$MODULE_NAME | sed -n 's/.*"abi":\({.*}\).*}$/\1/p') as const" > abis/$MODULE_NAME.ts

npx prettier abis/*.ts --write # -- run prettier on abi!

echo "done ✨"