import { FileUploader } from "react-drag-drop-files";
import "./csvDropzone.css";

interface CsvDropzoneProps {
    onFileLoaded: (text: string, fileName: string) => void;
    disabled?: boolean;
}

export default function CsvDropzone({ onFileLoaded, disabled }: CsvDropzoneProps) {
    const handleChange = (file: File) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                onFileLoaded(reader.result, file.name);
            }
        };
        reader.readAsText(file);
    };

    return (
        <FileUploader handleChange={handleChange} name="file" types={["csv"]} disabled={disabled}>
            <div className={`csvDropzone${disabled ? " csvDropzoneDisabled" : ""}`}>
                <p>Drag &amp; drop a CSV file here, or click to browse</p>
            </div>
        </FileUploader>
    );
}
