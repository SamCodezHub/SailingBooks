package com.sailingbooks.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(Listening.class);
        super.onCreate(state);
    }
}
