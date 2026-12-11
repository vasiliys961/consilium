using System.Globalization;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Platform.Storage;
using Avalonia.Themes.Fluent;
using Avalonia.Threading;
using Opus.Hub;

namespace Opus.Hub.Desktop;

static class Program
{
    [STAThread] public static void Main(string[] args)
    {
        // Packaging smoke check: no UI, listener, files or credentials involved.
        if (args.SequenceEqual(new[] { "--verify-package" })) { Console.WriteLine("Opus Hub Bridge 0.2.0 " + System.Runtime.InteropServices.RuntimeInformation.RuntimeIdentifier); return; }
        AppBuilder.Configure<HubApplication>().UsePlatformDetect().StartWithClassicDesktopLifetime(args);
    }
}
sealed class HubApplication : Application
{
    public override void Initialize() { Name = "Opus Hub Bridge"; Styles.Add(new FluentTheme()); }
    public override void OnFrameworkInitializationCompleted()
    {
        if (ApplicationLifetime is IClassicDesktopStyleApplicationLifetime desktop) {
            desktop.ShutdownMode = ShutdownMode.OnMainWindowClose;
            desktop.MainWindow = new BridgeWindow();
        }
        base.OnFrameworkInitializationCompleted();
    }
}
sealed class BridgeWindow : Window
{
    readonly bool russian = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ru";
    readonly TextBox code = new() { IsReadOnly = true, FontSize = 30, HorizontalContentAlignment = HorizontalAlignment.Center };
    readonly TextBlock status = new() { TextWrapping = TextWrapping.Wrap };
    readonly Button copy = new();
    readonly BridgeServer server;
    string T(string en, string ru) => russian ? ru : en;
    public BridgeWindow()
    {
        Title = "Opus Hub Bridge"; Width = 660; Height = 470; MinWidth = 540; MinHeight = 440;
        server = new(ConfirmAsync, ChooseAsync);
        copy.Content = T("Copy code", "Скопировать код");
        copy.Click += async (_, _) => { if (Clipboard is { } clipboard) await clipboard.SetTextAsync(server.PairingCode); };
        var reset = new Button { Content = T("Disconnect / new code", "Отключить / новый код") };
        reset.Click += (_, _) => server.Disconnect();
        var heading = new TextBlock { Text = T("Connect your device export", "Передать экспорт прибора"), FontSize = 25, FontWeight = FontWeight.SemiBold };
        var help = new TextBlock { Text = T("In Hub, open Devices and enter this code.\nApprove the website here. Then choose a device export from Hub.", "В Hub откройте «Приборы» и введите этот код.\nПодтвердите сайт здесь. Затем из Hub выберите экспорт прибора."), TextWrapping = TextWrapping.Wrap, FontSize = 16 };
        var note = new TextBlock { Text = T("One component for Windows and Mac. Each file requires your selection. Closing this app ends access. This preview transfers files; it does not operate a medical device.", "Один компонент для Windows и Mac. Каждый файл выбираете вы. Закрытие приложения прекращает доступ. Эта пробная версия передаёт файлы, управление прибором не выполняется."), TextWrapping = TextWrapping.Wrap, Foreground = Brushes.DimGray };
        Content = new StackPanel { Margin = new Thickness(26), Spacing = 18, Children = { heading, help, code, new StackPanel { Orientation = Orientation.Horizontal, Spacing = 12, Children = { copy, reset } }, status, note } };
        code.Text = server.PairingCode;
        server.Changed += view => Dispatcher.UIThread.Post(() => {
            code.Text = view.Origin is null ? view.Code : T("Paired", "Подключено"); copy.IsEnabled = view.Origin is null;
            status.Text = view.Busy ? T("Waiting for your action…", "Ожидается ваше действие…") : view.Origin is null ? T("Ready. Enter the code in Hub.", "Готово. Введите код в Hub.") : T("Connected to ", "Подключено к ") + view.Origin;
        });
        Opened += async (_, _) => {
            try { await server.StartAsync(); status.Text = T("Ready. Enter the code in Hub.", "Готово. Введите код в Hub."); }
            catch { copy.IsEnabled = false; code.Text = ""; status.Text = T("Could not start. Close another copy of Opus Hub Bridge and reopen this app.", "Не удалось запустить. Закройте другую копию Opus Hub Bridge и откройте приложение снова."); }
        };
        Closed += (_, _) => { server.Disconnect(); _ = server.DisposeAsync(); };
    }
    async Task<bool> ConfirmAsync(string origin, CancellationToken cancellation)
    {
        var pending = await Dispatcher.UIThread.InvokeAsync(() => ConfirmOnUiAsync(origin, cancellation));
        return pending;
    }
    async Task<bool> ConfirmOnUiAsync(string origin, CancellationToken cancellation)
    {
        var dialog = new Window { Title = T("Connect Hub", "Подключение Hub"), Width = 520, Height = 260, CanResize = false, WindowStartupLocation = WindowStartupLocation.CenterOwner };
        var allow = new Button { Content = T("Allow", "Разрешить") }; var cancel = new Button { Content = T("Cancel", "Отмена") };
        allow.Click += (_, _) => dialog.Close(true); cancel.Click += (_, _) => dialog.Close(false);
        dialog.Content = new StackPanel { Margin = new Thickness(24), Spacing = 20, Children = {
            new TextBlock { Text = T("Allow this Hub to request a file?", "Разрешить этому Hub запрашивать файл?"), FontSize = 19, TextWrapping = TextWrapping.Wrap },
            new TextBlock { Text = origin + "\n" + T("Each file will still require your selection.", "Каждый файл вы выбираете сами."), TextWrapping = TextWrapping.Wrap },
            new StackPanel { Orientation = Orientation.Horizontal, Spacing = 12, Children = { allow, cancel } }
        } };
        using var registered = cancellation.Register(() => Dispatcher.UIThread.Post(() => dialog.Close(false)));
        var result = await dialog.ShowDialog<bool>(this); cancellation.ThrowIfCancellationRequested(); return result;
    }
    async Task<string?> ChooseAsync(TransferRequest target, CancellationToken cancellation)
    {
        var pending = await Dispatcher.UIThread.InvokeAsync(async () => {
            cancellation.ThrowIfCancellationRequested(); Activate();
            var files = await StorageProvider.OpenFilePickerAsync(new FilePickerOpenOptions { Title = T("Choose a device export", "Выберите экспорт прибора") + " · " + target.Model, AllowMultiple = false, FileTypeFilter = [FilePickerFileTypes.All] });
            cancellation.ThrowIfCancellationRequested(); return files.Count == 1 ? files[0].TryGetLocalPath() : null;
        });
        return pending;
    }
}
