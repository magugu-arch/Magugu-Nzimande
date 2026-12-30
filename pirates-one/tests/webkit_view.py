#!/usr/bin/python3.12
"""A bare WebKit window for the tests: only the page, at a phone's size, driven by WebKitWebDriver (see viewers.js)."""
import os
import gi
gi.require_version('Gtk', '3.0')
gi.require_version('WebKit2', '4.1')
from gi.repository import Gtk, WebKit2

W, H = int(os.environ.get('VIEW_W', 393)), int(os.environ.get('VIEW_H', 739))
ctx = WebKit2.WebContext.get_default()
ctx.set_automation_allowed(True)


def make(_session):
    st = WebKit2.Settings()
    st.set_enable_javascript_markup(os.environ.get('VIEW_SCRIPTS', '1') == '1')
    st.set_property('hardware-acceleration-policy', WebKit2.HardwareAccelerationPolicy.NEVER)
    view = WebKit2.WebView(web_context=ctx, is_controlled_by_automation=True, settings=st)
    win = Gtk.Window(decorated=False)
    win.set_default_size(W, H)
    win.add(view)
    win.show_all()
    win.move(0, 0)
    return view


def started(_ctx, session):
    info = WebKit2.ApplicationInfo()
    info.set_name('view')
    info.set_version(2, 52, 0)
    session.set_application_info(info)
    session.connect('create-web-view', make)


ctx.connect('automation-started', started)
Gtk.main()
