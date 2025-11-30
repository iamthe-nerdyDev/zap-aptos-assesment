#!/bin/bash

aptos move compile --named-addresses deployer=default --skip-fetch-latest-git-deps

echo "done ✨"